# -*- coding: utf-8 -*-
"""
seed_diabetes_guideline_posts.py — ลงบทความ "แนวทางเบาหวาน 2027" เข้า `posts` (service ckd)

เขียนด้วยมือ ไม่ใช้ Claude gen เพราะเรื่องนี้ใกล้เส้นแดงของ พ.ร.บ.ยา: แนวทาง
ฉบับจริงพูดถึงกลุ่มยาหลายกลุ่ม แต่หน้าสาธารณะของเราห้ามมีชื่อยา กลุ่มยา ขนาดยา
หรือราคายา (CLAUDE.md) เนื้อหาจึงอยู่ในไฟล์นี้ให้รีวิวได้ใน diff และสคริปต์ตรวจ
คำต้องห้ามก่อนเขียนทุกครั้ง

ไม่ซ้ำกับบทความในเว็บโรงพยาบาล: เว็บโรงพยาบาลมีบทความความรู้สรุปแนวทางทีละตอน
(diabetes-guideline-2027-what-patients-should-know ใน roogondee/wmedicalhospital)
ส่วนบทความนี้เป็น "เช็กลิสต์ตรวจประจำปี" ที่พาไปเครื่องมือคำนวณ eGFR และหน้า /ckd
ตามหลัก "หนึ่งบทความ หนึ่ง URL" ใน Recent decisions 2026-11-13

Upsert ด้วย on_conflict="slug" แต่ตั้ง status='draft' ให้เจ้าของกด publish เองจาก
/admin ก่อน upsert จะเช็กว่า slug ที่จะเขียนไม่ใช่ของ service อื่น

Usage:
    python scripts/seed_diabetes_guideline_posts.py --dry-run
    python scripts/seed_diabetes_guideline_posts.py
"""

import argparse
import os
import re
import sys

SERVICE = "ckd"
CATEGORY = "CKD & โรคไต"
CKD_URL = "https://roogondee.com/ckd"
EGFR_URL = "https://roogondee.com/tools#egfr"
ADA_URL = (
    "https://diabetes.org/newsroom/press-releases/"
    "american-diabetes-association-releases-standards-care-diabetes-2027"
)

# ชื่อยาและกลุ่มยาที่แนวทางพูดถึง — ห้ามโผล่ในหน้าสาธารณะ
FORBIDDEN = re.compile(
    r"gliflozin|glutide|gliptin|glitazone|metformin|sglt-?2|glp-?1|dpp-?4|gip\b|"
    r"insulin|อินซูลิน|semaglutide|tirzepatide|ozempic|wegovy|mounjaro|statin|"
    r"ezetimibe|pcsk9|เมทฟอร์มิน|ยาลดน้ำหนัก|ฟรี|หายขาด|ดีที่สุด|การันตี|100%",
    re.IGNORECASE,
)

CTA_HTML = f"""
<h2>เริ่มจากรู้ค่าไตของตัวเอง</h2>
<p>ถ้ามีผลเลือดครั้งล่าสุดอยู่แล้ว ลองใส่ค่าครีเอตินินใน
<a href="{EGFR_URL}">เครื่องคำนวณ eGFR</a> เพื่อดูว่าไตกรองของเสียได้ระดับไหน
แล้วนำผลไปคุยกับแพทย์ ถ้ายังไม่เคยตรวจไต หรือผลผิดปกติ
<a href="{CKD_URL}">ดูรายละเอียดคลินิกไตและโรคเรื้อรัง</a> หรือโทร 081-902-3540</p>
<p><small>บทความนี้เป็นความรู้ทั่วไป ไม่ใช่คำแนะนำการรักษาเฉพาะบุคคล
ห้ามหยุดหรือปรับยาเองโดยไม่ปรึกษาแพทย์</small></p>
"""

POSTS = [
    {
        "title": "เบาหวาน 2027: แนวทางใหม่บอกให้ตรวจอะไรบ้างทุกปี — เช็กลิสต์ 7 ข้อก่อนพบหมอ",
        "slug": "diabetes-guideline-2027-yearly-checklist",
        "focus_kw": "แนวทางเบาหวาน 2027",
        "meta_desc": "สรุปแนวทางดูแลเบาหวานฉบับล่าสุด ADA 2027 เป็นเช็กลิสต์ 7 ข้อที่ผู้เป็นเบาหวานควรตรวจทุกปี ทั้งน้ำตาลสะสม ไต ตา เท้า ไขมัน ตับ และความดัน พร้อมคำถามที่ควรถามแพทย์",
        "content": f"""
<p>เมื่อวันที่ 14 ธันวาคม 2026 สมาคมโรคเบาหวานอเมริกัน (ADA) ออกแนวทางดูแลเบาหวาน
ฉบับปี 2027 ซึ่งแพทย์ทั่วโลกใช้อ้างอิง ข่าวส่วนใหญ่พูดถึงการรักษาแบบใหม่ แต่สิ่งที่
ผู้เป็นเบาหวานนำไปใช้ได้ทันทีคือ <strong>รายการตรวจที่ไม่ควรพลาดในแต่ละปี</strong>
เพราะภาวะแทรกซ้อนของเบาหวานเกือบทั้งหมดเริ่มต้นแบบไม่มีอาการ</p>

<p>บทความนี้สรุปเป็นเช็กลิสต์ 7 ข้อ พิมพ์หรือแคปหน้าจอไว้ แล้วเอาไปถามแพทย์ในการนัดครั้งหน้าได้เลย</p>

<h2>สิ่งที่แนวทางปี 2027 เน้นขึ้น</h2>
<ul>
  <li><strong>ดูแลไตและหัวใจตั้งแต่เนิ่นๆ</strong> ไม่รอให้มีอาการหรือภาวะแทรกซ้อนก่อน</li>
  <li><strong>เครื่องวัดน้ำตาลต่อเนื่อง (CGM)</strong> พิจารณาใช้ได้กว้างขึ้นตั้งแต่เริ่มวินิจฉัย</li>
  <li><strong>ประเมินความเสี่ยงหัวใจละเอียดขึ้น</strong> รวมถึงตรวจไขมันบางชนิดเพิ่ม</li>
  <li><strong>ตรวจเท้าตามระดับความเสี่ยง</strong> ของแต่ละคน</li>
  <li><strong>ดูแลใจและการนอน</strong> ไปพร้อมกับระดับน้ำตาล</li>
</ul>

<h2>เช็กลิสต์ 7 ข้อที่ควรตรวจทุกปี</h2>

<h3>1. น้ำตาลสะสม (HbA1c)</h3>
<p>ตรวจทุก 3–6 เดือน หรือตามที่แพทย์นัด ผู้ใหญ่ส่วนใหญ่ตั้งเป้าต่ำกว่า 7% แต่เป้าของ
แต่ละคนอาจต่างกันตามอายุ โรคร่วม และความเสี่ยงน้ำตาลต่ำ<br>
<em>ถามหมอ:</em> "เป้าน้ำตาลสะสมของผมหรือดิฉันควรเป็นเท่าไร"</p>

<h3>2. ไต: ต้องตรวจ 2 ค่าคู่กัน</h3>
<p>ค่าการกรองของไต (eGFR) จากเลือด และไข่ขาวในปัสสาวะ (uACR) อย่างน้อยปีละครั้ง
ตั้งแต่วินิจฉัยเบาหวานชนิดที่ 2 หลายคนตรวจแค่ครีเอตินินแต่ไม่เคยตรวจ uACR ซึ่งมัก
ผิดปกติก่อน eGFR จะลดลง แนวทางใหม่ยังใช้ผลตรวจไตช่วยเลือกการรักษาด้วย<br>
<em>ถามหมอ:</em> "ปีนี้ตรวจไข่ขาวในปัสสาวะหรือยัง"</p>

<h3>3. ตรวจจอประสาทตา</h3>
<p>เบาหวานขึ้นตาระยะแรกไม่มีอาการ ต้องถ่ายภาพหรือส่องตรวจจอประสาทตา ถ้าผลปกติ
ต่อเนื่อง แพทย์อาจนัดห่างขึ้นเป็นทุก 2 ปี</p>

<h3>4. ตรวจเท้าและประเมินความเสี่ยงแผล</h3>
<p>ตอนเรื่องเท้าในแนวทาง 2027 เขียนใหม่ทั้งหมด แพทย์จะจัดระดับความเสี่ยงการเกิดแผล
แล้วนัดตรวจถี่หรือห่างตามระดับ ที่บ้านควรดูเท้าทุกวัน หาแผล รอยแดง ตาปลา และ
ใส่รองเท้าที่พอดี</p>

<h3>5. ไขมันในเลือด</h3>
<p>แนวทางใหม่ประเมินความเสี่ยงหัวใจละเอียดขึ้น และแนะนำให้พิจารณาตรวจไขมันชนิดพิเศษ
เช่น Lp(a) ซึ่งถ่ายทอดทางพันธุกรรม คนที่ครอบครัวมีประวัติโรคหัวใจตั้งแต่อายุน้อยควร
ถามแพทย์เรื่องนี้</p>

<h3>6. การทำงานของตับ</h3>
<p>ภาวะไขมันพอกตับพบบ่อยในผู้เป็นเบาหวานและมักไม่มีอาการ การตรวจค่าตับช่วยให้แพทย์
ประเมินและวางแผนดูแลได้ตั้งแต่เนิ่นๆ</p>

<h3>7. ความดันโลหิต</h3>
<p>เป้าหมายทั่วไปคือต่ำกว่า 130/80 มิลลิเมตรปรอทถ้าทำได้อย่างปลอดภัย วัดที่บ้าน
แล้วจดบันทึกไปให้แพทย์ดู ช่วยได้มากกว่าการวัดที่คลินิกครั้งเดียว</p>

<h2>อีก 3 เรื่องที่แนวทางใหม่ให้ความสำคัญ</h2>
<ul>
  <li><strong>สุขภาพใจ:</strong> ความเครียด ความกังวล และความกลัวน้ำตาลต่ำ ส่งผลต่อการคุมน้ำตาล บอกแพทย์ได้ ไม่ต้องเก็บไว้คนเดียว</li>
  <li><strong>อาหาร:</strong> เน้นรูปแบบการกินโดยรวม ลดอาหารแปรรูปและน้ำตาลที่เติม ไม่แนะนำอาหารเสริมที่อ้างว่าช่วยลดน้ำหนัก</li>
  <li><strong>น้ำหนัก:</strong> เป้าแรกคือลด 5–7% ของน้ำหนักตั้งต้น และรักษาไว้ให้ได้ต่อเนื่อง</li>
</ul>

<p>ส่วนเรื่องการรักษา แนวทางให้แพทย์เลือกโดยดูภาพรวมของหัวใจ ไต ตับ และน้ำหนักตัว
จึงต่างกันในแต่ละคน สิ่งที่ทำได้คือกินยาต่อเนื่องตามที่แพทย์สั่ง และนำยาทุกตัวที่ใช้
อยู่ไปให้แพทย์ทบทวนทุกครั้ง</p>

<p>อ้างอิง: <a href="{ADA_URL}" target="_blank" rel="noopener">American Diabetes Association —
Standards of Care in Diabetes 2027</a> (Diabetes Care เล่ม 50 ฉบับเสริม 1)</p>
{CTA_HTML}
""",
    },
]


def violations(post: dict) -> list[str]:
    text = " ".join([post["title"], post["meta_desc"], post["content"]])
    return sorted({m.group(0) for m in FORBIDDEN.finditer(text)})


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="แสดงว่าจะเขียนอะไร แต่ไม่เขียนจริง")
    args = ap.parse_args()

    for post in POSTS:
        bad = violations(post)
        if bad:
            print(f"หยุด: {post['slug']} มีคำต้องห้าม {bad}")
            return 1

    if args.dry_run:
        for post in POSTS:
            print(f"[dry-run] {post['slug']} — {len(post['content'].strip())} ตัวอักษร, ไม่พบคำต้องห้าม")
        return 0

    from supabase import create_client

    sb = create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"], os.environ["SUPABASE_SECRET"])
    slugs = [p["slug"] for p in POSTS]

    # on_conflict="slug" เขียนทับเงียบ ๆ — เช็กก่อนว่าแถวที่มีอยู่เป็นของเราจริง
    existing = sb.table("posts").select("slug, service, status").in_("slug", slugs).execute().data or []
    for row in existing:
        if row.get("service") != SERVICE:
            print(f"หยุด: slug '{row['slug']}' มีอยู่แล้วและเป็น service='{row.get('service')}' "
                  f"— ไม่เขียนทับ กรุณาเปลี่ยน slug ในสคริปต์นี้ก่อน")
            return 1
        print(f"จะอัปเดตทับของเดิม: {row['slug']} (status ปัจจุบัน = {row.get('status')})")

    for post in POSTS:
        row = {
            "title": post["title"],
            "slug": post["slug"],
            "content": post["content"].strip(),
            "excerpt": post["meta_desc"][:300],
            "service": SERVICE,
            "category": CATEGORY,
            "focus_kw": post["focus_kw"],
            "meta_desc": post["meta_desc"],
            "image_url": "",
            # draft เสมอ — ให้คนรีวิวใน /admin ก่อน sitemap กรอง published อยู่แล้ว
            "status": "draft",
            "published_at": None,
        }
        sb.table("posts").upsert(row, on_conflict="slug").execute()
        print(f"บันทึกเป็นฉบับร่างแล้ว: {row['slug']}")

    print("\nเปิด /admin เพื่อรีวิวและกด publish เมื่อพร้อม")
    return 0


if __name__ == "__main__":
    sys.exit(main())
