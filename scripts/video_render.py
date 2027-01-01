# -*- coding: utf-8 -*-
"""
video_render.py — turn a short-video script into a 1080x1920 MP4.

Pure rendering, no network except the voice-over provider and the font
download (shared with fb_story.py). Used by daily_video.py.

Pipeline per scene:  Pillow frame (PNG) + narration audio  →  ffmpeg segment
                     with a slow zoom, then all segments are concatenated.

Voice-over providers, first one configured wins:
  1. Google Cloud Text-to-Speech  — GOOGLE_TTS_API_KEY (official, paid per
     character; voice GOOGLE_TTS_VOICE, default th-TH-Neural2-C)
  2. edge-tts                     — free, no key (unofficial Microsoft voice;
     voice EDGE_TTS_VOICE, default th-TH-PremwadeeNeural)
  3. silent                       — the clip still renders, subtitles carry it
Set VIDEO_TTS=google|edge|none to force one.

Every scene's narration is also burnt into the frame as a subtitle, so the
clip works on mute (most feed views) and when TTS is unavailable.
"""

from __future__ import annotations

import base64
import io
import json
import os
import shutil
import subprocess
import tempfile
import urllib.request
from dataclasses import dataclass

import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

W, H = 1080, 1920
FPS = 30
SAFE_X = 90  # keep text inside this margin; the zoom crops ~35px per side

FONT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts")
FONT_URLS = {
    "Sarabun-Regular.ttf":   "https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Regular.ttf",
    "Sarabun-Bold.ttf":      "https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-Bold.ttf",
    "Sarabun-ExtraBold.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/sarabun/Sarabun-ExtraBold.ttf",
}

MINT = (82, 183, 136)
FOREST = (27, 67, 50)

DISCLAIMER = "ข้อมูลสุขภาพทั่วไป ไม่ใช่การวินิจฉัย — มีอาการควรปรึกษาแพทย์"


# ─── FONTS ────────────────────────────────────────────────────────────────────

def _font_path(name: str) -> str:
    path = os.path.join(FONT_DIR, name)
    if os.path.isfile(path) and os.path.getsize(path) > 50_000:
        return path
    os.makedirs(FONT_DIR, exist_ok=True)
    req = urllib.request.Request(FONT_URLS[name], headers={"User-Agent": "roogondee-video/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp, open(path, "wb") as f:
        f.write(resp.read())
    return path


def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    # RAQM applies Thai mark positioning (ที่ ญี่ ปู่) — basic layout stacks marks badly
    engine = ImageFont.Layout.RAQM if features.check("raqm") else ImageFont.Layout.BASIC
    return ImageFont.truetype(_font_path(name), size=size, layout_engine=engine)


def load_fonts() -> dict[str, ImageFont.FreeTypeFont]:
    return {
        "brand":    _font("Sarabun-Bold.ttf", 44),
        "badge":    _font("Sarabun-Bold.ttf", 36),
        "headline": _font("Sarabun-ExtraBold.ttf", 88),
        "subtitle": _font("Sarabun-Bold.ttf", 50),
        "cta":      _font("Sarabun-ExtraBold.ttf", 60),
        "small":    _font("Sarabun-Regular.ttf", 30),
        "url":      _font("Sarabun-Bold.ttf", 38),
    }


# ─── THAI-SAFE WRAPPING ───────────────────────────────────────────────────────

# Thai vowels/tone marks that sit above/below the previous consonant. A line
# break must never land before one of these, or the mark renders orphaned.
_THAI_COMBINING = {chr(c) for c in (0x0E31, *range(0x0E34, 0x0E3B), *range(0x0E47, 0x0E4F))}
# Leading vowels (เ แ โ ใ ไ) belong with the consonant AFTER them.
_THAI_LEADING = {chr(c) for c in range(0x0E40, 0x0E45)}


def _clusters(text: str) -> list[str]:
    """Split into units a line may break between (Thai syllable-ish clusters)."""
    out: list[str] = []
    for ch in text:
        if out and (ch in _THAI_COMBINING or out[-1][-1] in _THAI_LEADING):
            out[-1] += ch
        else:
            out.append(ch)
    return out


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    """Wrap at spaces first (the script asks for spaces between phrases);
    a phrase still too wide is broken between clusters, never inside one."""
    text = " ".join((text or "").split())
    if not text:
        return []
    lines: list[str] = []
    cur = ""
    for word in text.split(" "):
        trial = word if not cur else f"{cur} {word}"
        if draw.textlength(trial, font=font) <= max_width:
            cur = trial
            continue
        if cur:
            lines.append(cur)
            cur = ""
        if draw.textlength(word, font=font) <= max_width:
            cur = word
            continue
        for cl in _clusters(word):
            if draw.textlength(cur + cl, font=font) <= max_width:
                cur += cl
            else:
                if cur:
                    lines.append(cur)
                cur = cl
    if cur:
        lines.append(cur)
    return lines


def _line_h(font: ImageFont.FreeTypeFont) -> int:
    asc, desc = font.getmetrics()
    return asc + desc


def _draw_centered(draw, lines, font, y, fill, line_gap=8, shadow=True) -> int:
    for line in lines:
        w = draw.textlength(line, font=font)
        x = (W - w) / 2
        if shadow:
            for ox, oy in ((-3, 3), (3, 3), (0, 4)):
                draw.text((x + ox, y + oy), line, font=font, fill=(0, 0, 0))
        draw.text((x, y), line, font=font, fill=fill)
        y += _line_h(font) + line_gap
    return y


# ─── BACKGROUND ───────────────────────────────────────────────────────────────

def gradient(top: tuple, bottom: tuple) -> Image.Image:
    col = Image.new("RGB", (1, H))
    for y in range(H):
        t = y / (H - 1)
        col.putpixel((0, y), tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)))
    return col.resize((W, H))


def background_from_image(img: Image.Image) -> Image.Image:
    """A 16:9 article cover → 9:16: blurred cover-fill behind, the sharp photo
    as a band in the upper third (where the headline does not sit)."""
    img = img.convert("RGB")
    scale = max(W / img.width, H / img.height)
    fill = img.resize((int(img.width * scale) + 1, int(img.height * scale) + 1), Image.LANCZOS)
    left = (fill.width - W) // 2
    top = (fill.height - H) // 2
    bg = fill.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(28))
    band_w = W - 2 * 60
    band = img.resize((band_w, int(img.height * band_w / img.width)), Image.LANCZOS)
    mask = Image.new("L", band.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, band.width, band.height), radius=36, fill=255)
    bg.paste(band, (60, 300), mask)
    return bg


def fetch_image(url: str) -> Image.Image | None:
    if not url:
        return None
    try:
        r = requests.get(url, timeout=30)
        r.raise_for_status()
        return Image.open(io.BytesIO(r.content))
    except Exception as e:  # noqa: BLE001 — a missing cover must not stop the clip
        print(f"  ⚠️ cover image unavailable ({e}) — using gradient")
        return None


# ─── FRAMES ───────────────────────────────────────────────────────────────────

@dataclass
class Scene:
    on_screen: str
    narration: str


def render_frame(scene: Scene, *, index: int, total: int, bg: Image.Image, label: str,
                 fonts: dict, cta: str = "", url_line: str = "", has_photo_band: bool = False) -> Image.Image:
    img = bg.copy().convert("RGBA")
    shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    # darker toward the bottom where the subtitle sits
    for y in range(H):
        a = int(70 + 120 * (y / H))
        sd.line([(0, y), (W, y)], fill=(0, 0, 0, a))
    img = Image.alpha_composite(img, shade)
    draw = ImageDraw.Draw(img)

    # brand pill + service badge
    brand = "รู้ก่อนดี"
    bw = draw.textlength(brand, font=fonts["brand"])
    draw.rounded_rectangle((W / 2 - bw / 2 - 36, 90, W / 2 + bw / 2 + 36, 186), radius=48, fill=MINT)
    draw.text((W / 2 - bw / 2, 104), brand, font=fonts["brand"], fill=(255, 255, 255))
    lw = draw.textlength(label, font=fonts["badge"])
    draw.rounded_rectangle((W / 2 - lw / 2 - 28, 206, W / 2 + lw / 2 + 28, 280), radius=37, fill=(255, 255, 255))
    draw.text((W / 2 - lw / 2, 216), label, font=fonts["badge"], fill=FOREST)

    # progress dots
    dot_y = H - 70
    start = W / 2 - (total - 1) * 14
    for i in range(total):
        r = 9 if i == index else 6
        fill = (255, 255, 255) if i == index else (255, 255, 255, 120)
        draw.ellipse((start + i * 28 - r, dot_y - r, start + i * 28 + r, dot_y + r), fill=fill)

    # headline
    head_lines = wrap_text(draw, scene.on_screen, fonts["headline"], W - 2 * SAFE_X)[:4]
    head_h = len(head_lines) * (_line_h(fonts["headline"]) + 6)
    head_y = (1000 if has_photo_band else 820) - head_h // 2
    _draw_centered(draw, head_lines, fonts["headline"], head_y, fill=(255, 255, 255), line_gap=6)

    is_last = index == total - 1
    if is_last and cta:
        cw = draw.textlength(cta, font=fonts["cta"])
        cy = head_y + head_h + 50
        draw.rounded_rectangle((W / 2 - cw / 2 - 50, cy, W / 2 + cw / 2 + 50, cy + 120), radius=60, fill=(255, 255, 255))
        draw.text((W / 2 - cw / 2, cy + 18), cta, font=fonts["cta"], fill=FOREST)
        if url_line:
            _draw_centered(draw, wrap_text(draw, url_line, fonts["url"], W - 2 * SAFE_X)[:2],
                           fonts["url"], cy + 150, fill=(255, 255, 255))

    # subtitle box
    sub_lines = wrap_text(draw, scene.narration, fonts["subtitle"], W - 2 * SAFE_X - 40)[:6]
    if sub_lines:
        lh = _line_h(fonts["subtitle"]) + 6
        box_h = len(sub_lines) * lh + 50
        box_top = H - 190 - box_h
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(overlay).rounded_rectangle(
            (SAFE_X - 20, box_top, W - SAFE_X + 20, box_top + box_h), radius=28, fill=(0, 0, 0, 165))
        img = Image.alpha_composite(img, overlay)
        draw = ImageDraw.Draw(img)
        _draw_centered(draw, sub_lines, fonts["subtitle"], box_top + 22, fill=(255, 255, 255),
                       line_gap=6, shadow=False)

    dw = draw.textlength(DISCLAIMER, font=fonts["small"])
    draw.text(((W - dw) / 2, H - 140), DISCLAIMER, font=fonts["small"], fill=(230, 230, 230))
    return img.convert("RGB")


# ─── VOICE-OVER ───────────────────────────────────────────────────────────────

def _tts_google(text: str, out_path: str) -> bool:
    key = os.environ.get("GOOGLE_TTS_API_KEY", "").strip()
    if not key:
        return False
    voice = os.environ.get("GOOGLE_TTS_VOICE", "th-TH-Neural2-C").strip()
    r = requests.post(
        f"https://texttospeech.googleapis.com/v1/text:synthesize?key={key}",
        json={
            "input": {"text": text},
            "voice": {"languageCode": "th-TH", "name": voice},
            "audioConfig": {"audioEncoding": "MP3", "speakingRate": 1.08},
        },
        timeout=60,
    )
    r.raise_for_status()
    with open(out_path, "wb") as f:
        f.write(base64.b64decode(r.json()["audioContent"]))
    return True


def _tts_edge(text: str, out_path: str) -> bool:
    exe = shutil.which("edge-tts")
    if not exe:
        return False
    voice = os.environ.get("EDGE_TTS_VOICE", "th-TH-PremwadeeNeural").strip()
    subprocess.run([exe, "--voice", voice, "--rate=+8%", "--text", text, "--write-media", out_path],
                   check=True, capture_output=True, timeout=120)
    return os.path.getsize(out_path) > 1000


def synthesize(text: str, out_path: str) -> str:
    """Returns the provider used ('google' | 'edge' | 'none')."""
    forced = os.environ.get("VIDEO_TTS", "").strip().lower()
    order = [forced] if forced else ["google", "edge"]
    for name in order:
        fn = {"google": _tts_google, "edge": _tts_edge}.get(name)
        if not fn:
            continue
        try:
            if fn(text, out_path):
                return name
        except Exception as e:  # noqa: BLE001 — fall through to the next provider
            print(f"  ⚠️ TTS {name} failed: {str(e)[:200]}")
    return "none"


def media_duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path],
        check=True, capture_output=True, text=True,
    ).stdout
    return float(json.loads(out)["format"]["duration"])


def silent_duration(text: str) -> float:
    # ~11 Thai characters per second of reading, 3.5–9 s per scene
    return max(3.5, min(9.0, len(text) / 11))


# ─── ASSEMBLY ─────────────────────────────────────────────────────────────────

def _segment(frame_png: str, audio: str | None, duration: float, out_path: str) -> None:
    frames = int(round(duration * FPS))
    vf = (f"scale={int(W * 1.1)}:{int(H * 1.1)},"
          f"zoompan=z='min(1+0.0007*on,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
          f":d=1:s={W}x{H}:fps={FPS},format=yuv420p")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-framerate", str(FPS), "-i", frame_png]
    if audio:
        cmd += ["-i", audio]
    else:
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]
    cmd += ["-vf", vf, "-frames:v", str(frames), "-t", f"{duration:.3f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-r", str(FPS),
            "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
            "-af", f"apad=whole_dur={duration:.3f}", out_path]
    subprocess.run(cmd, check=True, timeout=600)


def render_video(scenes: list[Scene], *, label: str, colors: tuple[tuple, tuple], cover_url: str,
                 cta: str, url_line: str, out_path: str, workdir: str | None = None) -> dict:
    """Render the clip. Returns {'duration': s, 'tts': provider, 'thumbnail': png path}."""
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg not installed")
    work = workdir or tempfile.mkdtemp(prefix="rgd-video-")
    os.makedirs(work, exist_ok=True)
    fonts = load_fonts()
    cover = fetch_image(cover_url)
    bg = background_from_image(cover) if cover else gradient(*colors)

    segments: list[str] = []
    providers: set[str] = set()
    total = 0.0
    thumb = ""
    for i, sc in enumerate(scenes):
        frame = render_frame(sc, index=i, total=len(scenes), bg=bg, label=label, fonts=fonts,
                             cta=cta, url_line=url_line, has_photo_band=cover is not None)
        frame_path = os.path.join(work, f"frame{i}.png")
        frame.save(frame_path)
        if i == 0:
            thumb = os.path.join(work, "thumbnail.jpg")
            frame.save(thumb, quality=90)
        audio_path = os.path.join(work, f"voice{i}.mp3")
        provider = synthesize(sc.narration, audio_path)
        providers.add(provider)
        if provider != "none":
            dur = media_duration(audio_path) + 0.45
            audio = audio_path
        else:
            dur, audio = silent_duration(sc.narration), None
        seg = os.path.join(work, f"seg{i}.mp4")
        _segment(frame_path, audio, dur, seg)
        segments.append(seg)
        total += dur

    listing = os.path.join(work, "concat.txt")
    with open(listing, "w") as f:
        f.writelines(f"file '{s}'\n" for s in segments)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listing,
                    "-c", "copy", "-movflags", "+faststart", out_path], check=True, timeout=300)
    return {"duration": round(total, 1), "tts": ",".join(sorted(providers)), "thumbnail": thumb}
