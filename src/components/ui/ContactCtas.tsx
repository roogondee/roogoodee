'use client'
import { track } from '@/lib/analytics/track'
import { useTranslation } from '@/lib/i18n/context'
import { useRefCode } from '@/components/ui/useRefCode'
import { CALL_DISPLAY, CALL_TEL, LINE_ADD_URL, hospitalLink, lineMessageUrl } from '@/lib/contact'
import { REF_LINE_TEXT } from '@/lib/refcodes'
import type { Service } from '@/types'

// Call + add-LINE buttons used by every public page since 2026-11-28, in
// place of the voucher quiz and the leave-your-number forms (owner: make
// calling and adding LINE easier, and conversions easier to measure).
//
// Measurement: a tap fires contact_call_click / contact_line_click, which
// src/lib/analytics/track.ts maps to the Google Ads action
// ads_conversion_Contact_Us_1 and to Meta's standard Contact event. The LINE
// button pre-fills a CL- ref code (the generic "ต้องการนัดพบแพทย์ / สอบถาม
// บริการ" program — no new migration), so a LINE message still becomes a lead
// carrying the ad click, and a counter visit with that code still reports
// offline (src/lib/growth/ref-visits.ts). The hospital link is navigation,
// fired as hospital_site_click and deliberately NOT a conversion.
//
// Privacy: std / mind / dna never put the service into the LINE text or into
// analytics — the event says only where on the page the tap happened.

const SENSITIVE: ReadonlySet<Service> = new Set<Service>(['std', 'mind', 'dna'])

// What the pre-filled LINE message says the visitor came about.
const LINE_TOPIC: Partial<Record<Service, string>> = {
  glp1: 'ดูแลน้ำหนัก / เบาหวาน',
  ckd: 'ตรวจไต',
  foreign: 'ตรวจสุขภาพแรงงานต่างด้าว',
  mens: 'สุขภาพผู้ชาย',
  women: 'สุขภาพผู้หญิง',
}

export type ContactCtaVariant = 'pair' | 'nav' | 'stack'

export default function ContactCtas({
  placement,
  service,
  variant = 'pair',
  showHospital = false,
  dark = false,
  className = '',
}: {
  /** Where on the page: hero, nav, cta, sticky, footer, blog, ... */
  placement: string
  service?: Service
  variant?: ContactCtaVariant
  showHospital?: boolean
  dark?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const c = t.common
  const { refCode, lineUrl: plainLineUrl } = useRefCode('clinic')
  const sensitive = service ? SENSITIVE.has(service) : false
  const topic = service && !sensitive ? LINE_TOPIC[service] : undefined
  const lineUrl = refCode
    ? lineMessageUrl(`${REF_LINE_TEXT.clinic}${topic ? `: ${topic}` : ''} (${refCode})`)
    : plainLineUrl

  const params: Record<string, unknown> = {
    placement,
    ref_code: refCode || 'none',
    ...(service && !sensitive ? { service } : {}),
  }

  const onLine = () => track('contact_line_click', params)
  const onCall = () => track('contact_call_click', params)

  if (variant === 'nav') {
    return (
      <a
        href={CALL_TEL}
        onClick={onCall}
        aria-label={c.ctaCall}
        className={`bg-forest text-white px-2.5 md:px-5 py-2 rounded-full text-xs font-semibold hover:bg-sage transition-all whitespace-nowrap ${className}`}
      >
        <span className="md:hidden">📞{c.callUs}</span>
        <span className="hidden md:inline">{c.ctaCall}</span>
      </a>
    )
  }

  const lineBtn = (
    <a
      href={lineUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onLine}
      className="flex-1 flex items-center justify-center gap-2 bg-[#06C755] text-white px-7 py-4 rounded-full text-sm font-bold hover:brightness-95 transition-all shadow-lg"
    >
      {c.ctaLine}
    </a>
  )
  const callBtn = (
    <a
      href={CALL_TEL}
      onClick={onCall}
      className={`flex-1 flex items-center justify-center gap-2 px-7 py-4 rounded-full text-sm font-bold transition-all ${
        dark ? 'bg-white text-forest hover:bg-cream' : 'bg-forest text-white hover:bg-sage shadow-lg'
      }`}
    >
      {c.ctaCall}
    </a>
  )

  return (
    <div className={className}>
      <div className={`flex gap-3 ${variant === 'stack' ? 'flex-col' : 'flex-col sm:flex-row'}`}>
        {lineBtn}
        {callBtn}
      </div>
      {showHospital && <HospitalLink placement={placement} dark={dark} className="mt-3" />}
    </div>
  )
}

export function HospitalLink({
  placement,
  path,
  dark = false,
  className = '',
}: {
  placement: string
  path?: string
  dark?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <a
      href={hospitalLink(placement, path)}
      target="_blank"
      rel="noopener"
      onClick={() => track('hospital_site_click', { placement })}
      className={`block text-center text-xs underline underline-offset-2 ${dark ? 'text-white/70 hover:text-white' : 'text-muted hover:text-forest'} ${className}`}
    >
      {t.common.ctaHospital} — {t.common.ctaHospitalDesc}
    </a>
  )
}

// Footer contact list: plain-looking links, but every tap is counted.
export function FooterContactLinks() {
  const { t } = useTranslation()
  const cls = 'hover:text-white transition-colors'
  return (
    <>
      <li>
        <a href={LINE_ADD_URL} target="_blank" rel="noopener noreferrer" className={cls}
          onClick={() => track('contact_line_click', { placement: 'footer' })}>
          LINE: @roogondee
        </a>
      </li>
      <li>
        <a href={CALL_TEL} className={cls} onClick={() => track('contact_call_click', { placement: 'footer' })}>
          📞 {CALL_DISPLAY}
        </a>
      </li>
      <li>
        <a href={hospitalLink('footer')} target="_blank" rel="noopener" className={cls}
          onClick={() => track('hospital_site_click', { placement: 'footer' })}>
          {t.common.ctaHospital} (2uhospital.com)
        </a>
      </li>
    </>
  )
}

// Drop-in for the retired lead forms: same white card, call + LINE inside.
export function ContactCard({ placement, service, compact = false }: { placement: string; service?: Service; compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className={`bg-white rounded-3xl shadow-xl text-center ${compact ? 'p-5' : 'p-7 md:p-10'}`}>
      <p className={`font-display text-forest mb-2 ${compact ? 'text-lg' : 'text-2xl md:text-3xl'}`}>{t.common.ctaCardTitle}</p>
      <p className="text-muted text-sm mb-5">{t.common.ctaCardDesc}</p>
      <ContactCtas placement={placement} service={service} showHospital />
    </div>
  )
}
