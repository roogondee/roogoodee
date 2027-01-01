# -*- coding: utf-8 -*-
"""
social_publish.py — upload one vertical clip to each social platform.

Each publisher returns a Result. A platform whose credentials are not set
returns status 'skipped' (not an error): the clip is still on the website and
in the run's artifact, and the daily summary tells the team to post it by hand.

  youtube    YT_CLIENT_ID + YT_CLIENT_SECRET + YT_REFRESH_TOKEN
             (scope youtube.upload). YT_PRIVACY default public.
  facebook   FB_PAGE_ID + FB_PAGE_ACCESS_TOKEN (pages_manage_posts).
             Blocked today by the Business role — docs/fb-token-runbook.md 2C.
  instagram  IG_USER_ID + IG_PAGE_ACCESS_TOKEN (falls back to the FB Page
             token); needs instagram_content_publish.
  tiktok     TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET + TIKTOK_REFRESH_TOKEN
             (scope video.publish). Until TikTok audits the app every post is
             forced to SELF_ONLY (private) — TIKTOK_PRIVACY overrides once audited.

Every clip is AI-assisted (synthetic voice, generated text), so it is
labelled as such where the platform has a field for it.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass
from datetime import datetime, timezone

import requests

GRAPH = f"https://graph.facebook.com/{os.environ.get('FB_GRAPH_VERSION', 'v19.0').strip() or 'v19.0'}"


@dataclass
class Result:
    platform: str
    status: str  # posted | failed | skipped
    external_id: str = ""
    url: str = ""
    error: str = ""


def _env(name: str) -> str:
    return os.environ.get(name, "").strip()


def _err(resp: requests.Response) -> str:
    try:
        body = resp.json()
    except ValueError:
        body = resp.text
    return f"HTTP {resp.status_code}: {str(body)[:400]}"


# ─── YOUTUBE SHORTS ───────────────────────────────────────────────────────────

def publish_youtube(video_path: str, meta: dict) -> Result:
    cid, secret, refresh = _env("YT_CLIENT_ID"), _env("YT_CLIENT_SECRET"), _env("YT_REFRESH_TOKEN")
    if not (cid and secret and refresh):
        return Result("youtube", "skipped", error="ยังไม่ได้ตั้ง YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN")
    tok = requests.post("https://oauth2.googleapis.com/token", data={
        "client_id": cid, "client_secret": secret, "refresh_token": refresh, "grant_type": "refresh_token",
    }, timeout=30)
    if not tok.ok:
        return Result("youtube", "failed", error="refresh token ใช้ไม่ได้ — " + _err(tok))
    access = tok.json()["access_token"]

    title = meta["youtube_title"]
    if "#shorts" not in title.lower():
        title = f"{title} #Shorts"
    body = {
        "snippet": {
            "title": title[:100],
            "description": meta["youtube_description"][:4900],
            "tags": [h.lstrip("#") for h in meta.get("hashtags", [])][:15],
            "categoryId": "27",  # Education
            "defaultLanguage": "th",
            "defaultAudioLanguage": "th",
        },
        "status": {
            "privacyStatus": _env("YT_PRIVACY") or "public",
            "selfDeclaredMadeForKids": False,
            "containsSyntheticMedia": True,
        },
    }
    size = os.path.getsize(video_path)
    init = requests.post(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        headers={"Authorization": f"Bearer {access}", "Content-Type": "application/json; charset=UTF-8",
                 "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)},
        json=body, timeout=60,
    )
    if not init.ok:
        return Result("youtube", "failed", error=_err(init))
    with open(video_path, "rb") as f:
        up = requests.put(init.headers["Location"], data=f,
                          headers={"Content-Type": "video/mp4", "Content-Length": str(size)}, timeout=600)
    if not up.ok:
        return Result("youtube", "failed", error=_err(up))
    vid = up.json()["id"]
    return Result("youtube", "posted", vid, f"https://www.youtube.com/shorts/{vid}")


# ─── FACEBOOK PAGE VIDEO ──────────────────────────────────────────────────────

def publish_facebook(video_url: str, meta: dict) -> Result:
    page, token = _env("FB_PAGE_ID"), _env("FB_PAGE_ACCESS_TOKEN")
    if not (page and token):
        return Result("facebook", "skipped", error="ยังไม่ได้ตั้ง FB_PAGE_ID / FB_PAGE_ACCESS_TOKEN")
    try:
        from fb_graph import preflight_page_token
        pre = preflight_page_token()
        if not pre.ok:
            return Result("facebook", "failed",
                          error="Page token ใช้โพสต์ไม่ได้ (ดู docs/fb-token-runbook.md ข้อ 2C)\n" + pre.message[:600])
    except Exception as e:  # noqa: BLE001 — preflight is advisory; the real call reports its own error
        print(f"  ⚠️ FB preflight skipped: {e}")
    r = requests.post(f"https://graph-video.facebook.com/{GRAPH.rsplit('/', 1)[-1]}/{page}/videos", data={
        "file_url": video_url,
        "title": meta["youtube_title"][:250],
        "description": meta["caption"],
        "access_token": token,
    }, timeout=300)
    if not r.ok:
        return Result("facebook", "failed", error=_err(r))
    vid = r.json().get("id", "")
    return Result("facebook", "posted", vid, f"https://www.facebook.com/{page}/videos/{vid}")


# ─── INSTAGRAM REELS ──────────────────────────────────────────────────────────

def publish_instagram(video_url: str, meta: dict) -> Result:
    ig = _env("IG_USER_ID")
    token = _env("IG_PAGE_ACCESS_TOKEN") or _env("FB_PAGE_ACCESS_TOKEN")
    if not (ig and token):
        return Result("instagram", "skipped", error="ยังไม่ได้ตั้ง IG_USER_ID / IG_PAGE_ACCESS_TOKEN")
    c = requests.post(f"{GRAPH}/{ig}/media", data={
        "media_type": "REELS", "video_url": video_url, "caption": meta["caption"][:2200],
        "share_to_feed": "true", "access_token": token,
    }, timeout=60)
    if not c.ok:
        return Result("instagram", "failed", error=_err(c))
    creation = c.json()["id"]
    for _ in range(36):  # Instagram fetches + transcodes the file: up to ~6 min
        time.sleep(10)
        s = requests.get(f"{GRAPH}/{creation}", params={"fields": "status_code,status", "access_token": token},
                         timeout=30)
        code = (s.json() or {}).get("status_code") if s.ok else None
        if code == "FINISHED":
            break
        if code == "ERROR":
            return Result("instagram", "failed", error=f"IG transcode error: {s.text[:300]}")
    else:
        return Result("instagram", "failed", error="IG ประมวลผลวิดีโอไม่เสร็จใน 6 นาที")
    p = requests.post(f"{GRAPH}/{ig}/media_publish", data={"creation_id": creation, "access_token": token},
                      timeout=60)
    if not p.ok:
        return Result("instagram", "failed", error=_err(p))
    mid = p.json()["id"]
    link = requests.get(f"{GRAPH}/{mid}", params={"fields": "permalink", "access_token": token}, timeout=30)
    return Result("instagram", "posted", mid, (link.json() or {}).get("permalink", "") if link.ok else "")


# ─── TIKTOK ───────────────────────────────────────────────────────────────────

TT = "https://open.tiktokapis.com/v2"


def _tiktok_access_token(sb) -> tuple[str, str]:
    """Returns (access_token, error). TikTok may rotate the refresh token, so
    the newest one is kept in social_credentials and preferred over the env."""
    key, secret = _env("TIKTOK_CLIENT_KEY"), _env("TIKTOK_CLIENT_SECRET")
    refresh = _env("TIKTOK_REFRESH_TOKEN")
    try:
        row = sb.table("social_credentials").select("refresh_token").eq("platform", "tiktok").execute().data
        if row:
            refresh = row[0]["refresh_token"]
    except Exception as e:  # noqa: BLE001 — table missing → fall back to env
        print(f"  ⚠️ social_credentials read failed: {e}")
    if not (key and secret and refresh):
        return "", "skip"
    r = requests.post(f"{TT}/oauth/token/", data={
        "client_key": key, "client_secret": secret, "grant_type": "refresh_token", "refresh_token": refresh,
    }, headers={"Content-Type": "application/x-www-form-urlencoded"}, timeout=30)
    if not r.ok or "access_token" not in r.json():
        return "", "refresh token ใช้ไม่ได้ — " + _err(r)
    data = r.json()
    new_refresh = data.get("refresh_token")
    if new_refresh and new_refresh != refresh:
        try:
            sb.table("social_credentials").upsert({
                "platform": "tiktok", "refresh_token": new_refresh,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }).execute()
        except Exception as e:  # noqa: BLE001
            print(f"  ⚠️ could not store rotated TikTok refresh token: {e}")
    return data["access_token"], ""


def publish_tiktok(video_path: str, meta: dict, sb) -> Result:
    access, err = _tiktok_access_token(sb)
    if err == "skip":
        return Result("tiktok", "skipped", error="ยังไม่ได้ตั้ง TIKTOK_CLIENT_KEY / SECRET / REFRESH_TOKEN")
    if err:
        return Result("tiktok", "failed", error=err)
    auth = {"Authorization": f"Bearer {access}", "Content-Type": "application/json; charset=UTF-8"}

    # TikTok requires the post to use a privacy level the creator offers today
    info = requests.post(f"{TT}/post/publish/creator_info/query/", headers=auth, timeout=30)
    if not info.ok:
        return Result("tiktok", "failed", error=_err(info))
    options = (info.json().get("data") or {}).get("privacy_level_options") or ["SELF_ONLY"]
    wanted = _env("TIKTOK_PRIVACY") or "SELF_ONLY"
    privacy = wanted if wanted in options else "SELF_ONLY"

    size = os.path.getsize(video_path)
    init = requests.post(f"{TT}/post/publish/video/init/", headers=auth, json={
        "post_info": {
            "title": meta["caption"][:2200],
            "privacy_level": privacy,
            "disable_comment": False,
            "disable_duet": False,
            "disable_stitch": False,
            "is_aigc": True,
        },
        "source_info": {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": size, "total_chunk_count": 1},
    }, timeout=60)
    if not init.ok or (init.json().get("error") or {}).get("code", "ok") != "ok":
        return Result("tiktok", "failed", error=_err(init))
    data = init.json()["data"]
    with open(video_path, "rb") as f:
        up = requests.put(data["upload_url"], data=f, headers={
            "Content-Type": "video/mp4", "Content-Length": str(size),
            "Content-Range": f"bytes 0-{size - 1}/{size}",
        }, timeout=600)
    if not up.ok:
        return Result("tiktok", "failed", error=_err(up))
    note = "" if privacy != "SELF_ONLY" else "โพสต์แบบส่วนตัว (แอปยังไม่ผ่าน TikTok audit) — เข้าแอปแล้วเปลี่ยนเป็นสาธารณะ"
    return Result("tiktok", "posted", data["publish_id"], "", note)
