import type { Metadata } from 'next'
import NavBar from '@/components/ui/NavBar'
import FooterFull from '@/components/ui/FooterFull'
import ContactCtas from '@/components/ui/ContactCtas'

// Call / LINE only since 2026-11-28 — the leave-your-number form
// (ContactForm.tsx) was retired at the owner's request: a tap on call or LINE
// is the conversion, measured as contact_call_click / contact_line_click.

export const metadata: Metadata = {
  title: 'ติดต่อเรา — โทรหรือแอดไลน์ | รู้ก่อนดี(รู้งี้)',
  description: 'ปรึกษาสุขภาพกับทีมรู้ก่อนดีและโรงพยาบาล W Medical สมุทรสาคร ไม่ต้องกรอกฟอร์ม โทร 081-902-3540 หรือแอดไลน์ @roogondee',
  alternates: { canonical: 'https://roogondee.com/contact' },
  openGraph: {
    title: 'ติดต่อเรา — รู้ก่อนดี(รู้งี้)',
    description: 'โทร 081-902-3540 หรือแอดไลน์ @roogondee ไม่ต้องกรอกฟอร์ม',
    url: 'https://roogondee.com/contact',
  },
}

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-cream">
      <NavBar />
      <section className="pt-28 md:pt-36 pb-16 px-6">
        <div className="max-w-lg mx-auto bg-white rounded-3xl shadow-xl p-6 md:p-10 text-center">
          <h1 className="font-display text-3xl md:text-4xl text-forest mb-3">ติดต่อเรา</h1>
          <p className="text-muted text-sm md:text-base leading-relaxed mb-8">
            ไม่ต้องกรอกฟอร์ม กดแอดไลน์หรือโทร คุยกับทีมได้เลย
            ทีมช่วยนัดพบแพทย์ที่โรงพยาบาล W Medical สมุทรสาครให้
          </p>
          <ContactCtas placement="contact_page" variant="stack" showHospital />
          <p className="text-xs text-muted mt-8">
            อาการฉุกเฉิน เจ็บหน้าอก หายใจไม่ออก โทร <a href="tel:1669" className="font-bold text-red-600">1669</a> ทันที
          </p>
        </div>
      </section>
      <FooterFull />
    </main>
  )
}
