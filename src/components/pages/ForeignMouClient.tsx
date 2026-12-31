'use client'
import { ContactCard } from '@/components/ui/ContactCtas'
import { trackCallClick, trackLineClick } from '@/components/ui/MouLeadForm'
import { Suspense } from 'react'
import { useTranslation } from '@/lib/i18n/context'
import th from '@/lib/i18n/locales/th'
import NavBar from '@/components/ui/NavBar'
import FooterMinimal from '@/components/ui/FooterMinimal'
import MouChat from '@/components/ui/MouChat'

const PHONE_TEL = 'tel:0819023540'
const PHONE_DISPLAY = '081-902-3540'

// English clinical names shown as a caption under each disease card in every locale
const DISEASE_EN = ['Leprosy', 'Tuberculosis', 'Elephantiasis', 'Drug Addiction', 'Chronic Alcoholism', 'Tertiary Syphilis']

const pageJsonLd = { '@context': 'https://schema.org', '@type': 'MedicalWebPage', name: 'ตรวจสุขภาพแรงงานต่างด้าว MOU / Work Permit — รู้ก่อนดี(รู้งี้)', url: 'https://roogondee.com/foreign/mou', specialty: 'Occupational Medicine' }
// FAQ schema stays pinned to Thai (primary SEO market) regardless of the visitor's locale
const thMou = th.foreignMou
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    { q: thMou.faq1q, a: thMou.faq1a }, { q: thMou.faq2q, a: thMou.faq2a },
    { q: thMou.faq3q, a: thMou.faq3a }, { q: thMou.faq4q, a: thMou.faq4a },
    { q: thMou.faq5q, a: thMou.faq5a }, { q: thMou.faq6q, a: thMou.faq6a },
  ].map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}

function CallButton({ position, label, sub, className = '' }: { position: string; label: string; sub?: string; className?: string }) {
  return (
    <a href={PHONE_TEL} onClick={() => trackCallClick(position)}
      className={`flex flex-col items-center justify-center gap-0.5 bg-amber-500 text-white px-8 py-4 rounded-full font-bold shadow-lg hover:bg-amber-600 transition-all hover:-translate-y-0.5 ${className}`}>
      <span className="flex items-center gap-2 text-base md:text-lg">📞 {label}</span>
      {sub && <span className="text-[11px] font-normal text-white/85">{sub}</span>}
    </a>
  )
}

export default function ForeignMouClient() {
  const { t } = useTranslation()
  const m = t.foreignMou

  const FAQS = [
    { q: m.faq1q, a: m.faq1a }, { q: m.faq2q, a: m.faq2a }, { q: m.faq3q, a: m.faq3a },
    { q: m.faq4q, a: m.faq4a }, { q: m.faq5q, a: m.faq5a }, { q: m.faq6q, a: m.faq6a },
  ]
  const DISEASES = [m.disease1, m.disease2, m.disease3, m.disease4, m.disease5, m.disease6]
    .map((name, i) => ({ name, en: DISEASE_EN[i] }))
  const HOSPITAL_STEPS = [
    { num: '1', title: m.hstep1Title, desc: m.hstep1Desc },
    { num: '2', title: m.hstep2Title, desc: m.hstep2Desc },
    { num: '3', title: m.hstep3Title, desc: m.hstep3Desc },
    { num: '4', title: m.hstep4Title, desc: m.hstep4Desc },
    { num: '5', title: m.hstep5Title, desc: m.hstep5Desc },
    { num: '6', title: m.hstep6Title, desc: m.hstep6Desc, highlight: true },
    { num: '7', title: m.hstep7Title, desc: m.hstep7Desc },
  ]

  return (
    <main className="min-h-screen bg-cream pb-20 md:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <NavBar />

      {/* Hero */}
      <section className="min-h-[70vh] flex items-center pt-20 pb-10 px-6 md:px-20 bg-gradient-to-br from-amber-50 via-cream to-cream">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-amber-100 border border-amber-200 text-amber-700 px-4 py-2 rounded-full text-xs font-semibold mb-6">{m.heroTag}</div>
          <h1 className="font-display text-4xl md:text-6xl text-forest leading-tight mb-5">
            {m.heroTitle1}<br />{m.heroTitle2}<br /><em className="text-amber-600">{m.heroTitle3}</em>
          </h1>
          <p className="text-muted text-base md:text-lg leading-relaxed mb-8 max-w-xl whitespace-pre-line">{m.heroDesc}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <CallButton position="hero" label={m.ctaCall} sub={m.ctaCallSub} />
            <a href="#lead-form" className="flex items-center justify-center gap-2 border-2 border-forest/30 text-forest px-7 py-4 rounded-full text-sm font-semibold hover:bg-forest hover:text-white transition-all">{m.ctaForm}</a>
          </div>
          <div className="flex flex-wrap gap-5 mt-8">
            {[m.trustPrice, m.trustTime, m.trustCert].map(text => (
              <div key={text} className="flex items-center gap-2 text-sm text-muted"><span className="w-2 h-2 bg-amber-500 rounded-full" />{text}</div>
            ))}
          </div>
        </div>
      </section>

      {/* Audience split */}
      <section className="py-16 md:py-24 px-6 md:px-20 bg-white">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-10">{m.audienceTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-amber-50 border border-amber-100 rounded-2xl p-7 flex flex-col">
              <h3 className="font-bold text-forest text-lg mb-2">{m.employerTitle}</h3>
              <p className="text-muted text-sm mb-4">{m.employerDesc}</p>
              <ul className="space-y-2 text-sm text-rtext mb-6 flex-1">
                {[m.employerB1, m.employerB2, m.employerB3].map(b => (
                  <li key={b} className="flex items-start gap-2"><span className="text-amber-600 mt-0.5">✓</span>{b}</li>
                ))}
              </ul>
              <div className="flex flex-col sm:flex-row gap-2">
                <a href={PHONE_TEL} onClick={() => trackCallClick('employer_card')} className="flex-1 flex items-center justify-center gap-2 bg-amber-500 text-white px-5 py-3 rounded-full text-sm font-bold hover:bg-amber-600 transition-all">📞 {PHONE_DISPLAY}</a>
                <a href="#lead-form" className="flex-1 flex items-center justify-center border border-forest/30 text-forest px-5 py-3 rounded-full text-sm font-semibold hover:bg-forest hover:text-white transition-all">{m.ctaForm}</a>
              </div>
            </div>
            <div className="bg-cream border border-mint/15 rounded-2xl p-7 flex flex-col">
              <h3 className="font-bold text-forest text-lg mb-2">{m.workerTitle}</h3>
              <p className="text-muted text-sm mb-4">{m.workerDesc}</p>
              <ul className="space-y-2 text-sm text-rtext mb-6 flex-1">
                {[m.workerB1, m.workerB2, m.workerB3].map(b => (
                  <li key={b} className="flex items-start gap-2"><span className="text-mint mt-0.5">✓</span>{b}</li>
                ))}
              </ul>
              <a href={PHONE_TEL} onClick={() => trackCallClick('worker_card')} className="flex items-center justify-center gap-2 bg-forest text-white px-5 py-3 rounded-full text-sm font-bold hover:bg-sage transition-all">📞 {PHONE_DISPLAY}</a>
            </div>
          </div>
        </div>
      </section>

      {/* Q&A assistant — placed straight after the audience split, before the
          long explainer sections: most of this page's traffic is mobile ad
          clicks that never scroll to the FAQ, and the questions that stop an
          employer from calling (price, group booking, documents) are answered
          here with a call / LINE / callback button attached to every answer. */}
      <section id="mou-chat" className="py-14 md:py-20 px-6 md:px-20 bg-cream scroll-mt-20">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-amber-600 mb-3">{m.chatSectionLabel}</p>
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-3">{m.chatSectionTitle}</h2>
          <p className="text-muted text-sm md:text-base mb-8 max-w-2xl">{m.chatSectionDesc}</p>
          {/* Suspense scoped to the chat so useSearchParams (utm/ttclid passthrough
              on the inline callback form) doesn't bail the page out of prerendering */}
          <Suspense fallback={<div className="bg-white rounded-3xl p-10 shadow-xl text-center text-muted text-sm">...</div>}>
            <MouChat />
          </Suspense>
        </div>
      </section>

      {/* Key facts */}
      <section className="py-12 px-6 md:px-20 bg-forest">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-2xl text-white mb-6">{m.factsTitle}</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[m.fact1, m.fact2, m.fact3, m.fact4, m.fact5].map(f => (
              <div key={f} className="bg-white/5 border border-white/10 rounded-2xl p-4 text-white/85 text-sm leading-snug">{f}</div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 prohibited diseases */}
      <section className="py-16 md:py-24 px-6 md:px-20 bg-white">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">{m.diseasesLabel}</p>
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-3">{m.diseasesTitle}</h2>
          <p className="text-muted text-sm md:text-base mb-10 max-w-2xl">{m.diseasesDesc}</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {DISEASES.map(d => (
              <div key={d.en} className="bg-cream border border-mint/15 rounded-2xl p-5">
                <h3 className="font-semibold text-forest text-sm mb-1">{d.name}</h3>
                {d.en !== d.name && <p className="text-muted text-xs">{d.en}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7-step hospital process + credentials */}
      <section className="py-16 md:py-24 px-6 md:px-20 bg-cream">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">{m.hospitalLabel}</p>
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-3">{m.hospitalTitle}</h2>
          <p className="text-muted text-sm md:text-base mb-10 max-w-2xl">{m.hospitalDesc}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {HOSPITAL_STEPS.map(s => (
              <div key={s.num} className={`relative rounded-2xl p-5 border ${s.highlight ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-200' : 'bg-white border-mint/15'}`}>
                {s.highlight && (
                  <span className="absolute -top-2 right-4 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full tracking-wider">{m.newBadge}</span>
                )}
                <div className="flex items-start gap-3">
                  <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${s.highlight ? 'bg-amber-500 text-white' : 'bg-mint/15 text-mint'}`}>{s.num}</span>
                  <div>
                    <h3 className="font-semibold text-forest text-sm mb-1 leading-snug">{s.title}</h3>
                    <p className="text-muted text-xs leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* Official license names, numbers, and the address are legal proper nouns — always Thai */}
          <div className="mt-8 bg-mint/5 border border-mint/15 rounded-2xl p-5 text-xs text-muted leading-relaxed">
            <strong className="text-forest">{m.credsLabel}:</strong> ใบอนุญาตสถานพยาบาล (สมุทรสาคร) 001/2569 · ห้องแล็บมาตรฐาน MOPH LAB (มาตรฐานห้องปฏิบัติการทางการแพทย์ กระทรวงสาธารณสุข) · ทีมงานผ่านการอบรม Iris Scan & Facial Recognition จากอธิบดีกรมควบคุมโรค ·{' '}
            <a href="https://mrd.hss.moph.go.th/mrd1_hss/?p=12942" target="_blank" rel="noopener noreferrer" className="text-mint hover:underline">{m.credsVerifyLink}</a>
            <div className="mt-2">{m.credsLocation}: โรงพยาบาลพันธมิตร โรงพยาบาลทั่วไปขนาดเล็ก — 99/26 หมู่ 5 ต.บางน้ำจืด อ.เมืองสมุทรสาคร จ.สมุทรสาคร 74000</div>
          </div>
        </div>
      </section>

      {/* Lead form */}
      <section id="lead-form" className="py-16 md:py-24 px-6 md:px-20 bg-gradient-to-br from-amber-50 via-cream to-cream scroll-mt-20">
        <div className="max-w-xl mx-auto">
          {/* Suspense scoped to the form so useSearchParams doesn't bail the whole page out of prerendering */}
          <Suspense fallback={<div className="bg-white rounded-3xl p-10 shadow-xl text-center text-muted text-sm">...</div>}>
            <ContactCard placement="mou_form" service="foreign" />
          </Suspense>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 px-6 md:px-20 bg-white">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">FAQ</p>
          <h2 className="font-display text-3xl text-forest mb-10">{t.common.faq}</h2>
          <div className="space-y-3">
            {FAQS.map((item, i) => (
              <details key={i} className="group bg-cream border border-mint/15 rounded-2xl overflow-hidden">
                <summary className="flex items-center justify-between px-6 py-5 cursor-pointer list-none font-semibold text-forest text-sm hover:bg-mint/5 transition-colors">{item.q}<span className="ml-4 flex-shrink-0 w-6 h-6 rounded-full bg-mint/15 flex items-center justify-center text-mint text-xs transition-transform group-open:rotate-45">＋</span></summary>
                <div className="px-6 pb-5 text-muted text-sm leading-relaxed border-t border-mint/10 pt-4">{item.a}</div>
              </details>
            ))}
          </div>
          <p className="text-center text-sm text-muted mt-8">
            <a href="#mou-chat" className="text-forest font-semibold underline hover:text-sage">{m.chatSectionTitle} →</a>
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 px-6 md:px-20 bg-cream">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-4">{m.ctaTitle}</h2>
          <p className="text-muted mb-8">{m.ctaDesc}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <CallButton position="final_cta" label={m.ctaCall} />
            <a href="https://line.me/ti/p/@roogondee" target="_blank" rel="noopener noreferrer" onClick={() => trackLineClick('final_cta')} className="flex items-center justify-center bg-[#06C755] text-white px-8 py-4 rounded-full text-sm font-bold hover:bg-[#00B04B] transition-all">💬 LINE @roogondee</a>
          </div>
        </div>
      </section>

      <FooterMinimal />

      {/* Sticky mobile call bar — ads traffic is mostly mobile; keep the number one tap away */}
      <div className="fixed bottom-0 left-0 right-0 z-50 p-3 bg-white/95 backdrop-blur border-t border-amber-200 md:hidden">
        <a href={PHONE_TEL} onClick={() => trackCallClick('sticky_bar')}
          className="flex items-center justify-center gap-2 bg-amber-500 text-white py-3.5 rounded-full font-bold text-base shadow-lg">
          📞 {m.callBar}
        </a>
      </div>
    </main>
  )
}
