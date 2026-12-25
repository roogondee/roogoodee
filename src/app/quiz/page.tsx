import type { Metadata } from 'next'
import Link from 'next/link'

// The bots' fallback reply and the LINE welcome message both send people to
// /quiz, which had no page (only /quiz/<service>). This is the picker.

export const metadata: Metadata = {
  title: 'แบบประเมินสุขภาพ — เลือกหัวข้อที่อยากรู้ | รู้ก่อนดี(รู้งี้)',
  description: 'เลือกแบบประเมินสุขภาพที่ตรงกับคุณ ใช้เวลาประมาณ 2 นาที ทำใน LINE',
  alternates: { canonical: 'https://roogondee.com/quiz' },
}

const QUIZ_LINKS: Array<{ href: string; title: string; desc: string }> = [
  { href: '/quiz/glp1', title: 'น้ำหนักและเบาหวาน (GLP-1)', desc: 'ประเมินความเสี่ยงเบาหวานและน้ำหนัก' },
  { href: '/quiz/std', title: 'STD และ PrEP HIV', desc: 'ประเมินความเสี่ยงแบบเป็นส่วนตัว' },
  { href: '/quiz/ckd', title: 'โรคไต (CKD)', desc: 'ประเมินความเสี่ยงโรคไตเรื้อรัง' },
  { href: '/quiz/mens', title: 'สุขภาพชาย 40+', desc: 'ฮอร์โมนและสุขภาพทางเพศ' },
  { href: '/quiz/women', title: 'สุขภาพเพศหญิง', desc: 'ประจำเดือน ตกขาว วัยทอง และการตรวจคัดกรอง' },
  { href: '/quiz/mind', title: 'สุขภาพจิตและความสัมพันธ์', desc: 'ประเมินความเครียดและอารมณ์' },
  { href: '/quiz/dna', title: 'ตรวจ DNA พิสูจน์บิดา-บุตร', desc: 'ปรึกษาประเภทการตรวจและเอกสารที่ต้องใช้' },
]

export default function QuizIndexPage() {
  return (
    <main className="min-h-screen bg-cream px-6 py-24 md:px-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl text-forest">แบบประเมินสุขภาพ</h1>
        <p className="mt-3 text-sm text-forest/70">
          เลือกหัวข้อที่ตรงกับคุณ ใช้เวลาประมาณ 2 นาที และทำต่อใน LINE
        </p>
        <ul className="mt-8 space-y-3">
          {QUIZ_LINKS.map(q => (
            <li key={q.href}>
              <Link
                href={q.href}
                className="block rounded-2xl border border-forest/10 bg-white px-5 py-4 transition-colors hover:border-mint"
              >
                <span className="block font-bold text-forest">{q.title}</span>
                <span className="mt-1 block text-sm text-forest/60">{q.desc}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm text-forest/60">
          มีอาการไม่สบายและไม่แน่ใจว่าควรเลือกหัวข้อไหน?{' '}
          <Link href="/advice" className="font-bold text-forest underline">ปรึกษาอาการเบื้องต้น</Link>
        </p>
      </div>
    </main>
  )
}
