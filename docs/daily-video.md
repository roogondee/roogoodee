# คลิปสั้นรายวัน + โพสต์โซเชียลอัตโนมัติ

ทุกวัน 10:00 น. (หลัง autopost 09:00) workflow `🎬 RuGonDee Daily Video` จะ:

1. เลือกบทความล่าสุดที่เผยแพร่แล้วและยังไม่มีคลิป (ข้าม `dna`, `mind` — ตั้ง `VIDEO_SKIP_SERVICES` เปลี่ยนได้)
2. ให้ Claude เขียนสคริปต์ 5 ฉาก 45-60 วินาทีจากบทความ แล้วตรวจอัตโนมัติ: ห้ามชื่อยา ห้ามราคา/คำว่าฟรี/วอชเชอร์ ห้ามคำเกินจริง ตรวจภาษาไทย และตรวจ compliance ของ mens/mind — ไม่ผ่าน 3 รอบ = ไม่ทำคลิป
3. ทำคลิป 1080x1920 มีเสียงบรรยายภาษาไทย + ซับไตเติลบนจอ + ข้อความ "ข้อมูลทั่วไป ไม่ใช่การวินิจฉัย"
4. อัปโหลดไป Supabase Storage (bucket `videos`) แล้วแสดงใต้หัวบทความบนเว็บ ("คลิปสรุป 1 นาที") พร้อม `VideoObject` schema ให้ Google
5. โพสต์ไป YouTube Shorts / Facebook / Instagram Reels / TikTok — ช่องไหนยังไม่ได้ตั้งค่าจะข้ามไป
6. ส่งสรุปเข้า LINE/Discord ทีม: ลิงก์บทความ ลิงก์ไฟล์คลิป สถานะแต่ละช่อง และแคปชันสำหรับช่องที่ต้องโพสต์เอง

คลิปเก็บใน Artifacts ของ run นั้น 14 วัน ดาวน์โหลดไปโพสต์เองได้ (เช่น LINE VOOM)

## หลักเนื้อหา (ห้ามผ่อน)
- คลิปเป็น **ความรู้** ไม่ใช่โฆษณา: ข้อเสนอ (ตรวจฟรี วอชเชอร์ ราคา) อยู่บนเว็บ/LINE เท่านั้น
- ไม่มีชื่อยาเลย (พ.ร.บ.ยา + นโยบายทุกแพลตฟอร์ม)
- ติดป้าย AI ทุกที่ที่แพลตฟอร์มมีช่องให้ (YouTube `containsSyntheticMedia`, TikTok `is_aigc`) และเขียนในคำอธิบาย
- เว็บโรงพยาบาล (2uhospital.com) ยังไม่อยู่ในระบบนี้ — บทความที่นั่นต้องผ่านแพทย์ก่อนขึ้น

## ตั้งค่า (GitHub → Settings → Secrets and variables → Actions)

ฐานข้อมูล: migration `create_daily_video.sql` ถูก apply แล้ว (2026-12)

| ช่องทาง | Secrets | หมายเหตุ |
|---|---|---|
| เสียงบรรยาย | `GOOGLE_TTS_API_KEY` (ไม่บังคับ) | ไม่ตั้ง = ใช้เสียงฟรี edge-tts (ไม่เป็นทางการ อาจหยุดทำงานได้) ตั้งแล้วได้เสียง Google `th-TH-Neural2-C` ค่าใช้จ่ายราว 50-150 บาท/เดือน |
| YouTube Shorts | `YT_CLIENT_ID` `YT_CLIENT_SECRET` `YT_REFRESH_TOKEN` | Google Cloud → เปิด YouTube Data API v3 → OAuth client (Desktop) → ขอ refresh token scope `https://www.googleapis.com/auth/youtube.upload` ด้วยบัญชีเจ้าของช่อง ถ้าแอปอยู่ในโหมด Testing token จะหมดใน 7 วัน — ต้องกด Publish app |
| Facebook | `FB_PAGE_ID` `FB_PAGE_ACCESS_TOKEN` | มีอยู่แล้ว แต่ **ยังโพสต์ไม่ได้** จนกว่า Business admin จะเพิ่มสิทธิ์ — `docs/fb-token-runbook.md` ข้อ 2C |
| Instagram | `IG_USER_ID` (+ `IG_PAGE_ACCESS_TOKEN` ถ้าไม่ใช้ token เพจ) | ต้องมีสิทธิ์ `instagram_content_publish` ผ่าน App Review |
| TikTok | `TIKTOK_CLIENT_KEY` `TIKTOK_CLIENT_SECRET` `TIKTOK_REFRESH_TOKEN` | สมัคร developers.tiktok.com → Content Posting API scope `video.publish` ก่อนผ่าน audit ทุกคลิปจะเป็น **ส่วนตัว** (ต้องเข้าแอปเปลี่ยนเป็นสาธารณะ) ผ่าน audit แล้วตั้ง Variable `TIKTOK_PRIVACY=PUBLIC_TO_EVERYONE` |

ช่องที่ยังไม่ได้ทำ และเหตุผล: LINE OA (บรอดแคสต์ทุกวันเสียค่าข้อความ — ใช้ `line_broadcast.yml` ที่มีอยู่), Google Business Profile (API ไม่รับวิดีโอในโพสต์), X (API เสียเงิน)

## กดรันเอง
Actions → 🎬 RuGonDee Daily Video → Run workflow
- `dry_run` = ทำคลิปอย่างเดียว ไม่อัปโหลดไม่โพสต์ — ใช้ทดสอบครั้งแรก
- `slug` = ทำคลิปจากบทความที่เลือก ถ้าบทความนั้นมีคลิปแล้ว จะโพสต์ซ้ำเฉพาะช่องที่ยังไม่สำเร็จ (ตาราง `social_posts` กันโพสต์ซ้ำ)

## ข้อมูล
- `posts.short_video_url`, `posts.video_script` (สคริปต์ + ความยาว + TTS ที่ใช้), `posts.video_created_at`
- `social_posts` — หนึ่งแถวต่อ (บทความ, ช่องทาง): `posted | failed | skipped` + ลิงก์/ข้อผิดพลาด
- `social_credentials` — refresh token ล่าสุดของ TikTok (TikTok เปลี่ยน token ทุกครั้งที่ refresh)
- event `article_video_play` ใน GA4 — วัดว่าคนกดดูคลิปบนเว็บ (ไม่ใช่ Ads conversion)

## โค้ด
`scripts/daily_video.py` (ขั้นตอนหลัก) · `scripts/video_render.py` (ทำคลิป) · `scripts/social_publish.py` (อัปโหลดแต่ละช่อง) · `src/components/ui/ArticleShortVideo.tsx`
