'use client'
import Link from 'next/link'
import PillarHeroImage from '@/components/ui/PillarHeroImage'
import { useTranslation } from '@/lib/i18n/context'
import { track } from '@/lib/analytics/track'
import NavBar from '@/components/ui/NavBar'
import FooterMinimal from '@/components/ui/FooterMinimal'
import CertPromoBanner from '@/components/ui/CertPromoBanner'

const jsonLd = {"@context":"https://schema.org","@type":"MedicalWebPage",name:"ตรวจสุขภาพแรงงานต่างด้าว — รู้ก่อนดี(รู้งี้)",url:"https://roogondee.com/foreign",specialty:"Occupational Medicine"}

export default function ForeignClient({ showWorkPermitBanner = false }: { showWorkPermitBanner?: boolean }) {
  const { t } = useTranslation()
  const f = t.foreign

  const INCLUDES = [
    { icon: '🧪', title: f.service1Title, desc: f.service1Desc },
    { icon: '📄', title: f.service2Title, desc: f.service2Desc },
    { icon: '👥', title: f.service3Title, desc: f.service3Desc },
    { icon: '🌏', title: f.service4Title, desc: f.service4Desc },
  ]
  const STEPS = [
    { num: '01', title: f.step1Title, desc: f.step1Desc },
    { num: '02', title: f.step2Title, desc: f.step2Desc },
    { num: '03', title: f.step3Title, desc: f.step3Desc },
  ]
  const FAQS = [
    { q: f.faq1q, a: f.faq1a },
    { q: f.faq2q, a: f.faq2a },
    { q: f.faq3q, a: f.faq3a },
    { q: f.faq4q, a: f.faq4a },
    { q: f.faq5q, a: f.faq5a },
  ]
  const HOSPITAL_STEPS = [
    { num: '1', title: f.hospStep1Title, desc: f.hospStep1Desc },
    { num: '2', title: f.hospStep2Title, desc: f.hospStep2Desc },
    { num: '3', title: f.hospStep3Title, desc: f.hospStep3Desc },
    { num: '4', title: f.hospStep4Title, desc: f.hospStep4Desc },
    { num: '5', title: f.hospStep5Title, desc: f.hospStep5Desc },
    { num: '6', title: f.hospStep6Title, desc: f.hospStep6Desc, highlight: true },
    { num: '7', title: f.hospStep7Title, desc: f.hospStep7Desc },
  ]

  return (
    <main className="min-h-screen bg-cream">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <NavBar />

      {/* DEADLINE BANNER — shown only while the renewal window is open (src/lib/workpermit/deadline.ts) */}
      {showWorkPermitBanner && (
      <section className="pt-20 md:pt-24 px-6 md:px-20 pb-2">
        <Link href="/foreign/workpermit" className="block max-w-5xl mx-auto bg-red-50 border border-red-200 hover:bg-red-100 transition-colors rounded-2xl px-5 py-4 flex flex-col md:flex-row gap-2 md:items-center">
          <span className="text-2xl">⏰</span>
          <div className="flex-1 text-sm">
            <span className="font-bold text-red-700">ประกาศสำคัญ — </span>
            <span className="text-red-700/85">มติ ครม. 29 ธ.ค. 2569 แรงงานเมียนมา ลาว เวียดนาม ใบอนุญาตหมดอายุ 13 ก.พ. หรือ 31 มี.ค. 2570 ต่ออายุได้ถึง 13 ก.พ. 2572 ดูรายละเอียด →</span>
          </div>
        </Link>
      </section>
      )}

      {/* Without the banner above, the hero itself has to clear the fixed navbar. */}
      <section className={`min-h-[70vh] flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-14 pb-16 lg:pb-10 relative overflow-hidden ${showWorkPermitBanner ? 'pt-6' : 'pt-24 md:pt-28'} px-6 md:px-20 bg-gradient-to-br from-amber-50 via-cream to-cream`}>
        <div className="max-w-3xl w-full lg:flex-1 relative z-10">
          <div className="inline-flex items-center gap-2 bg-amber-100 border border-amber-200 text-amber-700 px-4 py-2 rounded-full text-xs font-semibold mb-6">{f.heroTag}</div>
          <h1 className="font-display text-4xl md:text-6xl text-forest leading-tight mb-5">
            {f.heroTitle1}<br/>{f.heroTitle2}<br/><em className="text-amber-600">{f.heroTitle3}</em>
          </h1>
          <p className="text-muted text-base md:text-lg leading-relaxed mb-8 max-w-xl whitespace-pre-line">{f.heroDesc}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link href="/contact?service=foreign" className="flex items-center justify-center gap-2 bg-forest text-white px-8 py-4 rounded-full text-sm font-semibold hover:bg-sage transition-all shadow-lg">{f.ctaQuote}</Link>
            <a href="tel:0819023540" onClick={() => track('contact_call_click', { placement: 'hero', service: 'foreign' })} className="flex items-center justify-center gap-2 border-2 border-amber-300 text-amber-700 px-7 py-4 rounded-full text-sm font-semibold hover:bg-amber-50 transition-all">{f.ctaCall}</a>
          </div>
          <div className="flex flex-wrap gap-5 mt-8">
            {[['📄', f.trustCert], ['👥', f.trustGroup], ['🌏', f.trustNations]].map(([icon, text]) => (
              <div key={text} className="flex items-center gap-2 text-sm text-muted"><span className="w-6 h-6 bg-amber-100 rounded-full flex items-center justify-center text-xs">{icon}</span>{text}</div>
            ))}
          </div>
          <Link href="/foreign/mou" className="inline-flex items-center gap-2 mt-6 text-sm font-semibold text-amber-700 hover:text-amber-800 underline underline-offset-4">
            {f.mouLinkText}
          </Link>
        </div>
        <PillarHeroImage service="foreign" alt={String(f.heroTag)} badgeIcon="📄" badgeTitle={String(f.trustCert)} blobClass="bg-amber-300/40" />
      </section>

      <section className="py-16 md:py-24 px-6 md:px-20 bg-white">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">{f.servicesLabel}</p>
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-10">{f.servicesTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {INCLUDES.map(item => (
              <div key={item.title} className="bg-amber-50 border border-amber-100 rounded-2xl p-6">
                <span className="text-3xl mb-3 block">{item.icon}</span>
                <h3 className="font-semibold text-forest text-base mb-2">{item.title}</h3>
                <p className="text-muted text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Year-round program entry point. Sits right after "our services",
          which is the moment an HR manager has just read what the statutory
          checkup covers and asks what else there is. Amber, not red, so it
          does not read as a second deadline alarm next to the work-permit
          banner at the top of the page. */}
      <section className="py-14 px-6 md:px-20 bg-cream">
        <div className="max-w-5xl mx-auto bg-amber-50 border border-amber-100 rounded-2xl p-7 md:p-9">
          <h2 className="font-display text-2xl md:text-3xl text-forest mb-3">{f.programLinkTitle}</h2>
          <p className="text-muted text-sm leading-relaxed mb-5">{f.programLinkDesc}</p>
          <Link href="/foreign/health-program"
            onClick={() => track('healthprogram_entry_click', { service: 'foreign', position: 'foreign_hub' })}
            className="inline-flex items-center gap-2 text-forest font-semibold text-sm underline hover:text-sage">
            {f.programLinkCta}
          </Link>
        </div>
      </section>

      <section className="pb-14 px-6 md:px-20 bg-cream">
        <CertPromoBanner position="foreign_hub" className="max-w-5xl mx-auto" />
      </section>

      <section className="py-16 md:py-20 px-6 md:px-20 bg-forest">
        <div className="max-w-4xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-leaf mb-3">{f.stepsLabel}</p>
          <h2 className="font-display text-3xl text-white mb-10">{f.stepsTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map(s => (
              <div key={s.num} className="bg-white/5 border border-white/10 rounded-2xl p-6 relative">
                <span className="absolute top-4 right-5 font-display text-5xl text-white/5 font-bold">{s.num}</span>
                <h3 className="font-bold text-white text-lg mb-2">{s.title}</h3>
                <p className="text-white/55 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 px-6 md:px-20 bg-white">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">{f.hospStepsLabel}</p>
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-3">{f.hospStepsTitle}</h2>
          <p className="text-muted text-sm md:text-base mb-10 max-w-2xl">{f.hospStepsDesc}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {HOSPITAL_STEPS.map(s => (
              <div key={s.num} className={`relative rounded-2xl p-5 border ${s.highlight ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-200' : 'bg-cream border-mint/15'}`}>
                {s.highlight && (
                  <span className="absolute -top-2 right-4 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full tracking-wider">{f.newBadge}</span>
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
          <div className="mt-8 bg-mint/5 border border-mint/15 rounded-2xl p-5 text-xs text-muted leading-relaxed">
            <strong className="text-forest">{f.credsLabel}</strong> {f.credsText}{' '}
            <a href="https://mrd.hss.moph.go.th/mrd1_hss/?p=12942" target="_blank" rel="noopener noreferrer" className="text-mint hover:underline">{f.credsVerifyLink}</a>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 px-6 md:px-20 bg-cream">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs font-bold tracking-widest uppercase text-mint mb-3">FAQ</p>
          <h2 className="font-display text-3xl text-forest mb-10">{t.common.faq}</h2>
          <div className="space-y-3">
            {FAQS.map((item, i) => (
              <details key={i} className="group bg-white border border-mint/15 rounded-2xl overflow-hidden">
                <summary className="flex items-center justify-between px-6 py-5 cursor-pointer list-none font-semibold text-forest text-sm hover:bg-mint/5 transition-colors">{item.q}<span className="ml-4 flex-shrink-0 w-6 h-6 rounded-full bg-mint/15 flex items-center justify-center text-mint text-xs transition-transform group-open:rotate-45">＋</span></summary>
                <div className="px-6 pb-5 text-muted text-sm leading-relaxed border-t border-mint/10 pt-4">{item.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 px-6 md:px-20 bg-white">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-display text-3xl md:text-4xl text-forest mb-4">{f.ctaTitle}</h2>
          <p className="text-muted mb-8">{f.ctaDesc}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/contact?service=foreign" className="bg-forest text-white px-8 py-4 rounded-full text-sm font-bold hover:bg-sage transition-all shadow-lg">{f.ctaQuoteShort}</Link>
            <a href="https://line.me/ti/p/@roogondee" target="_blank" rel="noopener noreferrer" onClick={() => track('contact_line_click', { placement: 'cta', service: 'foreign' })} className="bg-[#06C755] text-white px-8 py-4 rounded-full text-sm font-bold hover:bg-[#00B04B] transition-all">💬 LINE @roogondee</a>
          </div>
        </div>
      </section>

      <FooterMinimal />
    </main>
  )
}
