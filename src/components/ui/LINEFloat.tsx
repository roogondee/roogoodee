'use client'
import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslation } from '@/lib/i18n/context'
import { track, trackWorkPermitLineClick } from '@/lib/analytics/track'
import { isWorkPermitWindowOpen } from '@/lib/workpermit/deadline'

// Paths where a LINE tap is a work-permit campaign contact, so it should count
// as one. Everything else fires a generic event that is deliberately NOT in
// ADS_CONVERSIONS — a LINE tap from the blog is not a campaign conversion and
// must not be attributed to one.
const WORKPERMIT_PATHS = ['/', '/foreign/workpermit']

export default function LINEFloat() {
  const [show, setShow] = useState(false)
  const { t } = useTranslation()
  const pathname = usePathname()

  useEffect(() => {
    // Surface the button quickly so the LINE CTA is clearly visible on
    // first view; a short delay keeps a smooth slide-in entrance.
    const timer = setTimeout(() => setShow(true), 800)
    return () => clearTimeout(timer)
  }, [])

  // Hide on quiz pages so the floating button can't overlap the form's
  // "ถัดไป" / "รับ Voucher" CTA on mobile. The quiz success screen has its
  // own LINE add-friend button.
  if (pathname?.startsWith('/quiz/')) return null

  // Both work-permit surfaces pin their own call/LINE bar to the bottom of the
  // viewport, and this button sits right on top of it — two LINE buttons in the
  // same corner, only one of which was tracked. The sticky bar wins. On the
  // homepage that bar only exists while the renewal window is open, so this
  // mirrors the same condition (see HomeWorkPermitHero / ChatWidget).
  if (pathname === '/foreign/workpermit') return null
  if (pathname === '/' && isWorkPermitWindowOpen()) return null

  // Same on /clinic and /medical-certificate, with one more reason: their LINE
  // buttons pre-fill the visitor's ref code (MC-/CL-), which is how a visit is
  // later tied back to the ad click. This plain add-friend link would drop it,
  // and its "ปรึกษาฟรี" label is a claim neither page may make.
  if (pathname === '/clinic' || pathname === '/medical-certificate') return null

  // /advice has its own sticky LINE + call bar, whose LINE button pre-fills
  // the visitor's symptom and AD- ref code; this one covered its call button.
  if (pathname === '/advice') return null

  // This was a bare <a> with no onClick at all: the most visually prominent
  // LINE CTA on the site (it pings and pulses) sat on both paid landing pages
  // sending nothing to GA4, Meta or Google Ads. Every LINE contact it produced
  // was invisible, which is a large part of why the campaign looked unmeasured.
  const onClick = () => {
    // Only while the renewal window is open: after it, a tap on the homepage
    // float is an ordinary LINE contact, not a work-permit conversion.
    if (pathname && WORKPERMIT_PATHS.includes(pathname) && isWorkPermitWindowOpen()) {
      trackWorkPermitLineClick('float')
    } else {
      track('line_float_click', { position: 'float', path: pathname })
    }
  }

  return (
    <a
      href="https://line.me/ti/p/@roogondee"
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      aria-label={t.common.lineConsultFree}
      className={`fixed bottom-24 right-4 z-40 flex items-center gap-2 bg-[#06C755] text-white rounded-full shadow-2xl ring-2 ring-white transition-all duration-500 hover:shadow-xl hover:scale-105 active:scale-95 ${show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'} md:right-6`}
    >
      <span className="absolute inset-0 rounded-full bg-[#06C755] animate-ping opacity-30" />
      <span className="absolute inset-0 rounded-full bg-[#06C755] animate-pulse opacity-40" />
      <span className="relative flex items-center gap-2 px-5 py-3.5">
        <svg className="w-6 h-6 fill-current flex-shrink-0" viewBox="0 0 24 24">
          <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/>
        </svg>
        <span className="text-sm md:text-base font-bold pr-1 whitespace-nowrap">{t.common.lineConsultFree}</span>
      </span>
    </a>
  )
}
