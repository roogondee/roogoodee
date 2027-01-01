# -*- coding: utf-8 -*-
"""
daily_video.py — one short vertical video per day from the newest article.

  1. pick the newest published post without a clip (autopost.py publishes at
     09:00; this runs at 10:00 Bangkok)
  2. Claude writes a 45-60 s script from the article (education only — no
     offer, price, drug name or promise), checked by compliance.py
  3. video_render.py renders a 1080x1920 MP4 with voice-over + subtitles
  4. upload to Supabase Storage (bucket `videos`) → posts.short_video_url, so the
     blog page shows the clip under the article
  5. social_publish.py posts it to YouTube Shorts / Facebook / Instagram /
     TikTok — each only if its credentials are set; results in social_posts
  6. one summary to the team (notify.py) with every link and what to post by hand

Env (all optional except the first four):
  ANTHROPIC_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET
  SITE_URL / REVALIDATE_SECRET        — refresh the article page
  VIDEO_POST_SLUG                     — make the clip for this slug instead
  VIDEO_SKIP_SERVICES                 — default "dna,mind" (sensitive pillars,
                                        same posture as FB Stories)
  VIDEO_PLATFORMS                     — default "youtube,facebook,instagram,tiktok"
  VIDEO_DRY_RUN=1                     — render only: no upload, no DB write, no post
  VIDEO_OUT                           — where to leave the MP4 (for the artifact)
  + the TTS and platform variables documented in video_render.py / social_publish.py

Exit code: 1 only when no clip could be made. A platform that fails is
reported in the summary but does not fail the run — the clip is already on the
website, and a red cron every morning for a permission nobody can fix from
code is noise (see CLAUDE.md "FB cron ปิดชั่วคราว").
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
import uuid
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import anthropic
import requests

import social_publish as sp
import video_render as vr
from compliance import (
    FORBIDDEN_GIVEAWAY,
    FORBIDDEN_OVERCLAIM,
    check_caption_compliance,
    check_thai_language,
)
from notify import notify

BKK = ZoneInfo("Asia/Bangkok")
SITE = (os.environ.get("SITE_URL") or "https://roogondee.com").rstrip("/")
MODEL = "claude-sonnet-5-5"
DRY_RUN = os.environ.get("VIDEO_DRY_RUN", "0") == "1"
SKIP_SERVICES = {s.strip() for s in (os.environ.get("VIDEO_SKIP_SERVICES") or "dna,mind").split(",") if s.strip()}
PLATFORMS = [p.strip() for p in (os.environ.get("VIDEO_PLATFORMS")
             or "youtube,facebook,instagram,tiktok").split(",") if p.strip()]
OUT = os.environ.get("VIDEO_OUT") or "/tmp/rgd-video/clip.mp4"

LABELS = {
    "glp1": "ลดน้ำหนัก & เบาหวาน", "std": "สุขภาพทางเพศ", "ckd": "ดูแลไต",
    "foreign": "สุขภาพแรงงาน", "mens": "สุขภาพชายวัย 40+", "women": "สุขภาพผู้หญิง",
    "mind": "สุขภาพใจ", "dna": "ตรวจ DNA",
}
COLORS = {
    "glp1": ((82, 183, 136), (27, 67, 50)), "std": ((66, 133, 165), (28, 67, 79)),
    "ckd": ((90, 137, 209), (27, 50, 80)), "women": ((236, 72, 153), (131, 24, 67)),
    "mens": ((61, 84, 124), (24, 32, 53)), "foreign": ((82, 183, 136), (27, 67, 50)),
    "mind": ((139, 92, 246), (46, 16, 101)), "dna": ((82, 183, 136), (27, 67, 50)),
}

# Prescription-drug names never go into a public clip (พ.ร.บ.ยา + every
# platform's ad/organic policy on prescription drugs). Brand + generic.
FORBIDDEN_DRUGS = (
    "ozempic", "wegovy", "saxenda", "mounjaro", "zepbound", "rybelsus", "victoza", "trulicity",
    "semaglutide", "liraglutide", "tirzepatide", "dulaglutide",
    "โอเซมปิก", "เวโกวี", "แซกเซนดา", "มันจาโร", "เซมากลูไทด์", "ลิรากลูไทด์",
    "viagra", "cialis", "sildenafil", "tadalafil", "ไวอากร้า", "เซียลิส",
)
# The clip educates; the offer lives on the website / LINE. No price, no "ฟรี".
FORBIDDEN_OFFER = ("ฟรี", "฿", "ส่วนลด", "โปรโมชั่น", "voucher", "วอชเชอร์", "โค้ด")


# ─── DATA ─────────────────────────────────────────────────────────────────────

def get_sb():
    from supabase import create_client
    return create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"], os.environ["SUPABASE_SECRET"])


def pick_post(sb) -> dict | None:
    cols = "id,title,slug,content,excerpt,service,image_url,published_at,short_video_url"
    slug = os.environ.get("VIDEO_POST_SLUG", "").strip()
    if slug:
        rows = sb.table("posts").select(cols).eq("slug", slug).execute().data
        return rows[0] if rows else None
    since = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    rows = (sb.table("posts").select(cols)
            .eq("status", "published").is_("short_video_url", "null")
            # news posts are promotions and render on /news, which has no clip player
            .neq("service", "news")
            .gte("published_at", since).order("published_at", desc=True).limit(30).execute().data)
    for r in rows:
        if r.get("service") not in SKIP_SERVICES and len(_plain(r.get("content") or "")) > 600:
            return r
    return None


def _plain(content: str) -> str:
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", content, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    return " ".join(html.unescape(text).split())


# ─── SCRIPT ───────────────────────────────────────────────────────────────────

SYSTEM = """คุณเขียนสคริปต์คลิปสั้นแนวตั้ง (YouTube Shorts / Reels / TikTok) ความยาว 45-60 วินาที
ให้เพจสุขภาพ "รู้ก่อนดี" (roogondee.com) จากบทความที่ให้มา เป้าหมายคือให้ความรู้ที่ใช้ได้จริง แล้วชวนไปอ่านฉบับเต็ม

กฎที่ห้ามละเมิด (กฎหมายโฆษณาสถานพยาบาล พ.ร.บ.ยา และนโยบายแพลตฟอร์ม):
- ให้ความรู้ทั่วไปเท่านั้น ห้ามวินิจฉัย ห้ามบอกว่าผู้ชม "เป็นโรค"
- ห้ามชื่อยาทุกชนิด (ทั้งชื่อการค้าและชื่อสามัญ) ห้ามขนาดยา
- ห้ามราคา ห้ามคำว่า ฟรี / ส่วนลด / โปรโมชั่น / วอชเชอร์ / โค้ด — ข้อเสนออยู่บนเว็บ ไม่อยู่ในคลิป
- ห้ามคำเกินจริง: หายขาด การันตี รับประกัน 100% ดีที่สุด อันดับ 1 ไม่มีผลข้างเคียง
- ห้ามรีวิว/คำบอกเล่าผู้ป่วย ห้ามภาพก่อน-หลัง
- ข้อเท็จจริงต้องมาจากบทความเท่านั้น ห้ามแต่งตัวเลขหรืองานวิจัยเพิ่ม
- ถ้าบทความพูดถึงอาการฉุกเฉิน ให้บอก "โทร 1669"

รูปแบบ:
- 5 ฉาก: ฉาก 1 = hook ที่ทำให้หยุดเลื่อน (คำถามหรือข้อเท็จจริงที่คนไม่รู้), ฉาก 2-4 = เนื้อหา
  ข้อละเรื่อง, ฉาก 5 = เมื่อไรควรพบแพทย์ + ชวนอ่านฉบับเต็มที่ roogondee.com หรือทัก LINE @roogondee
- on_screen: ข้อความบนจอ สั้น ไม่เกิน 28 ตัวอักษร
- narration: คำพูดของผู้บรรยาย ภาษาพูดเป็นกันเอง ลงท้าย "ค่ะ" ได้ ฉากละ 1-2 ประโยค
  รวมทุกฉาก 300-420 ตัวอักษร **เว้นวรรคระหว่างวลีทุก 2-4 คำ** (ใช้ตัดบรรทัดซับไตเติล)
- เขียนภาษาไทยที่ถูกต้อง สะกดถูก ไม่มีอีโมจิในข้อความบนจอและคำบรรยาย

ตอบเป็น JSON อย่างเดียว ไม่มีข้อความอื่น:
{"scenes":[{"on_screen":"...","narration":"..."}],
 "cta":"ข้อความปุ่มท้ายคลิป ≤ 16 ตัวอักษร",
 "youtube_title":"หัวข้อ ≤ 80 ตัวอักษร",
 "youtube_description":"2-4 ประโยคสรุป",
 "caption":"แคปชันโซเชียล 2-4 บรรทัด ใช้อีโมจิได้ 1-2 ตัว",
 "hashtags":["#รู้ก่อนดี","..."] (5-8 อัน)}"""


def _check(data: dict, service: str) -> list[str]:
    issues: list[str] = []
    scenes = data.get("scenes")
    if not isinstance(scenes, list) or not 4 <= len(scenes) <= 6:
        return ["scenes ต้องมี 4-6 ฉาก"]
    for key in ("cta", "youtube_title", "youtube_description", "caption"):
        if not isinstance(data.get(key), str) or not data[key].strip():
            issues.append(f"ขาด {key}")
    for i, sc in enumerate(scenes):
        if not (isinstance(sc, dict) and sc.get("on_screen", "").strip() and sc.get("narration", "").strip()):
            issues.append(f"ฉาก {i + 1} ไม่ครบ")
    if issues:
        return issues
    spoken = sum(len(s["narration"]) for s in scenes)
    if not 220 <= spoken <= 560:
        issues.append(f"คำบรรยายยาว {spoken} ตัวอักษร (ต้อง 220-560)")
    blob = "\n".join([*(s["on_screen"] + "\n" + s["narration"] for s in scenes),
                      data["cta"], data["youtube_title"], data["youtube_description"], data["caption"]])
    low = blob.lower()
    issues += [f"พบชื่อยา: {w}" for w in FORBIDDEN_DRUGS if w in low]
    issues += [f"พบคำข้อเสนอ: {w}" for w in FORBIDDEN_OFFER if w.lower() in low]
    if re.search(r"\d[\d,]*\s*บาท", blob):  # a price; bare "บาท" also matches บทบาท
        issues.append("พบราคา (ตัวเลข + บาท)")
    issues += [f"พบคำเกินจริง: {w}" for w in FORBIDDEN_OVERCLAIM if w.lower() in low]
    issues += [f"พบคำแจกยา: {w}" for w in FORBIDDEN_GIVEAWAY if w.lower() in low]
    ok, comp = check_caption_compliance(blob, service)
    if not ok:
        issues += comp
    ok, thai = check_thai_language(blob)
    if not ok:
        issues += thai
    return issues


def write_script(post: dict) -> dict:
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
    article = _plain(post.get("content") or "")[:7000]
    user = (f"บทความ: {post['title']}\nหมวด: {LABELS.get(post['service'], post['service'])}\n"
            f"ลิงก์: {SITE}/blog/{post['slug']}\n\n{article}")
    feedback = ""
    last: list[str] = []
    for attempt in range(3):
        msg = client.messages.create(
            model=MODEL, max_tokens=6000, system=SYSTEM,
            messages=[{"role": "user", "content": user + feedback}],
        )
        text = "".join(b.text for b in msg.content if getattr(b, "type", None) == "text").strip()
        text = re.sub(r"^```(?:json)?\s*|\s*```\s*$", "", text)
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            last = ["ตอบไม่ใช่ JSON"]
        else:
            last = _check(data, post["service"])
            if not last:
                return data
        print(f"  ⚠️ script attempt {attempt + 1} rejected: {last}")
        feedback = "\n\nร่างก่อนหน้าไม่ผ่านการตรวจ แก้ให้ผ่าน: " + " | ".join(last)
    raise ValueError("สคริปต์ไม่ผ่านการตรวจ 3 ครั้ง: " + " | ".join(last))


def youtube_description(data: dict, post: dict) -> str:
    return "\n\n".join([
        data["youtube_description"].strip(),
        f"อ่านฉบับเต็ม: {SITE}/blog/{post['slug']}",
        "ปรึกษาทีมรู้ก่อนดี: LINE @roogondee",
        "ข้อมูลสุขภาพทั่วไป ไม่ใช่การวินิจฉัย มีอาการควรปรึกษาแพทย์ | ฉุกเฉินโทร 1669\n"
        "คลิปนี้ใช้เสียงบรรยายสังเคราะห์และข้อความที่ AI ช่วยเรียบเรียงจากบทความ",
        " ".join(data.get("hashtags", [])[:8]),
    ])


def social_caption(data: dict, post: dict) -> str:
    return "\n\n".join([
        data["caption"].strip(),
        f"อ่านต่อ 👉 {SITE}/blog/{post['slug']}",
        "ข้อมูลทั่วไป ไม่ใช่การวินิจฉัย มีอาการควรปรึกษาแพทย์",
        " ".join(data.get("hashtags", [])[:8]),
    ])


# ─── STORAGE / DB ─────────────────────────────────────────────────────────────

def upload(sb, path: str, key: str, mime: str) -> str:
    bucket = "videos" if mime == "video/mp4" else "images"
    with open(path, "rb") as f:
        sb.storage.from_(bucket).upload(key, f.read(), {"content-type": mime, "upsert": "true"})
    return sb.storage.from_(bucket).get_public_url(key).rstrip("?")


def record(sb, post_id: str, res: sp.Result) -> None:
    sb.table("social_posts").upsert({
        "post_id": post_id, "platform": res.platform, "status": res.status,
        "external_id": res.external_id or None, "url": res.url or None, "error": res.error or None,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }, on_conflict="post_id,platform").execute()


def already_posted(sb, post_id: str) -> set[str]:
    rows = sb.table("social_posts").select("platform").eq("post_id", post_id).eq("status", "posted").execute().data
    return {r["platform"] for r in rows}


def revalidate(slug: str) -> None:
    secret = os.environ.get("REVALIDATE_SECRET", "").strip()
    if not secret:
        return
    try:
        requests.post(f"{SITE}/api/revalidate", params=[("path", f"/blog/{slug}"), ("secret", secret)], timeout=15)
    except requests.RequestException as e:
        print(f"  ⚠️ revalidate failed: {e}")


# ─── MAIN ─────────────────────────────────────────────────────────────────────

def main() -> int:
    print(f"🎬 รู้ก่อนดี Daily Video — {datetime.now(BKK):%Y-%m-%d %H:%M}")
    sb = get_sb()
    post = pick_post(sb)
    if not post:
        notify("ℹ️ รู้ก่อนดี วิดีโอรายวัน: ไม่มีบทความใหม่ที่ยังไม่มีคลิป วันนี้ข้าม")
        return 0
    print(f"📝 {post['title']} ({post['service']})")

    reuse = bool(post.get("short_video_url")) and bool(os.environ.get("VIDEO_POST_SLUG"))
    if reuse:
        # re-run for one slug: keep the clip, only retry the platforms that failed
        video_url = post["short_video_url"]
        script = sb.table("posts").select("video_script").eq("id", post["id"]).execute().data[0]["video_script"]
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with open(OUT, "wb") as f:
            f.write(requests.get(video_url, timeout=120).content)
        print("♻️  ใช้คลิปเดิม ลองโพสต์ช่องทางที่ยังไม่สำเร็จ")
    else:
        try:
            script = write_script(post)
            os.makedirs(os.path.dirname(OUT), exist_ok=True)
            info = vr.render_video(
                [vr.Scene(s["on_screen"].strip(), s["narration"].strip()) for s in script["scenes"]],
                label=LABELS.get(post["service"], "สุขภาพ"),
                colors=COLORS.get(post["service"], COLORS["glp1"]),
                cover_url=post.get("image_url") or "",
                cta=script["cta"].strip()[:20],
                url_line="roogondee.com • LINE @roogondee",
                out_path=OUT,
                workdir=os.path.join(os.path.dirname(OUT), "work"),
            )
        except Exception as e:  # noqa: BLE001
            notify(f"❌ รู้ก่อนดี วิดีโอรายวัน ทำคลิปไม่สำเร็จ: {post['title']}\n{str(e)[:400]}")
            raise
        script["render"] = {"duration": info["duration"], "tts": info["tts"]}
        print(f"🎞️  {info['duration']} วินาที, เสียง: {info['tts']}")
        if info["tts"] == "none":
            notify("⚠️ รู้ก่อนดี วิดีโอรายวัน: ไม่มีเสียงบรรยาย (TTS ใช้ไม่ได้) คลิปมีแต่ซับไตเติล")
        if DRY_RUN:
            print(f"🧪 dry run — คลิปอยู่ที่ {OUT}")
            print(json.dumps(script, ensure_ascii=False, indent=2))
            return 0
        key = f"{datetime.now(BKK):%Y/%m}/{uuid.uuid4()}.mp4"
        video_url = upload(sb, OUT, key, "video/mp4")
        sb.table("posts").update({
            "short_video_url": video_url, "video_script": script,
            "video_created_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", post["id"]).execute()
        revalidate(post["slug"])
        print(f"☁️  {video_url}")

    meta = {
        "youtube_title": script["youtube_title"].strip(),
        "youtube_description": youtube_description(script, post),
        "caption": social_caption(script, post),
        "hashtags": script.get("hashtags", []),
    }
    done = already_posted(sb, post["id"])
    results: list[sp.Result] = []
    for platform in PLATFORMS:
        if platform in done:
            continue
        print(f"📤 {platform}…")
        try:
            if platform == "youtube":
                res = sp.publish_youtube(OUT, meta)
            elif platform == "facebook":
                res = sp.publish_facebook(video_url, meta)
            elif platform == "instagram":
                res = sp.publish_instagram(video_url, meta)
            elif platform == "tiktok":
                res = sp.publish_tiktok(OUT, meta, sb)
            else:
                continue
        except Exception as e:  # noqa: BLE001 — one platform never blocks the others
            res = sp.Result(platform, "failed", error=str(e)[:400])
        print(f"   → {res.status} {res.url or res.error[:160]}")
        results.append(res)
        record(sb, post["id"], res)

    icon = {"posted": "✅", "failed": "❌", "skipped": "⏭️"}
    lines = [f"🎬 รู้ก่อนดี คลิปวันนี้: {post['title']}",
             f"บทความ + คลิป: {SITE}/blog/{post['slug']}", f"ไฟล์คลิป: {video_url}"]
    for r in results:
        detail = r.url or ""
        if r.error:
            detail = (detail + " " if detail else "") + r.error.splitlines()[0][:200]
        lines.append(f"{icon[r.status]} {r.platform}: {detail}".rstrip())
    manual = [r.platform for r in results if r.status != "posted"]
    if manual:
        lines.append(f"ช่องที่ต้องโพสต์เอง: {', '.join(manual)} — ใช้ไฟล์คลิปและแคปชันด้านล่าง")
        lines.append(meta["caption"])
    notify("\n".join(lines))
    return 0


if __name__ == "__main__":
    sys.exit(main())
