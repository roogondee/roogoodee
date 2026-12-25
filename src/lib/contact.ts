// One place for the ways a visitor reaches a person: call, LINE, or the
// hospital's own website. Every public CTA on roogondee.com uses these
// (src/components/ui/ContactCtas.tsx) since 2026-11-28, when the owner asked
// to drop the voucher quiz and the leave-your-number forms: a tap on call or
// LINE is the conversion now, and it is measured as contact_call_click /
// contact_line_click (src/lib/analytics/track.ts).
//
// No imports on purpose: pure, so tests can run it under `node --test`.

export const CALL_DISPLAY = '081-902-3540'
export const CALL_TEL = 'tel:0819023540'
export const LINE_OA_ID = '@roogondee'
export const LINE_ADD_URL = 'https://line.me/ti/p/@roogondee'

// The hospital site (roogondee/wmedicalhospital). Same value as
// HOSPITAL_ORIGIN in src/config/moved-to-hospital.ts.
export const HOSPITAL_SITE = 'https://www.2uhospital.com'

// Link to the hospital site, tagged so its GA4 shows which roogondee spot
// sent the visitor (utm_source=roogondee). The hospital links back with
// utm_source=2uhospital, which reaches our ref codes and leads as usual.
export function hospitalLink(placement: string, path = '/th'): string {
  const p = path.startsWith('/') ? path : `/${path}`
  const q = new URLSearchParams({
    utm_source: 'roogondee',
    utm_medium: 'referral',
    utm_campaign: placement.replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'site',
  })
  return `${HOSPITAL_SITE}${p}?${q.toString()}`
}

// A LINE chat with a message already typed, so the visitor only presses send
// and the team sees which service they came about. The ref code, when there
// is one, sits in brackets at the end (see src/lib/refcodes.ts).
export function lineMessageUrl(text: string, oaId = LINE_OA_ID): string {
  return `https://line.me/R/oaMessage/${encodeURIComponent(oaId)}/?${encodeURIComponent(text)}`
}
