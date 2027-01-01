// The work-permit renewal round approved by the Cabinet on 29 ธันวาคม 2569.
// Two groups renew, each before its own permit expires; anyone who misses that
// date may still apply within 45 days of it. Shared by /foreign/workpermit, the
// homepage hero, the /foreign banner, the sitemap and the Q&A bot. Keep the
// dates here only; nothing else should compute from its own copy.

const DAY_MS = 24 * 60 * 60 * 1000

// First instant after each date, Bangkok time (13 ก.พ. and 31 มี.ค. 2570 are
// still valid days).
const GROUP1_ENDS = new Date('2027-02-14T00:00:00+07:00')
const GROUP2_ENDS = new Date('2027-04-01T00:00:00+07:00')
export const LATE_FILING_DAYS = 45
// Group 2's late-filing allowance runs out last: end of 15 พ.ค. 2570.
const WINDOW_CLOSES = new Date(GROUP2_ENDS.getTime() + LATE_FILING_DAYS * DAY_MS)

// 'group1' / 'group2': counting down to that group's expiry date.
// 'late': both dates have passed; only the 45-day allowance is left. No
// countdown there, because the days left depend on the visitor's own permit.
export type WorkPermitPhase = 'group1' | 'group2' | 'late'
export type WorkPermitWindow = { phase: WorkPermitPhase; daysLeft: number }

// null once the round is over. daysLeft reads 0 on the expiry date itself.
export function workPermitWindow(now: Date = new Date()): WorkPermitWindow | null {
  const t = now.getTime()
  if (t >= WINDOW_CLOSES.getTime()) return null
  if (t >= GROUP2_ENDS.getTime()) return { phase: 'late', daysLeft: 0 }
  const phase = t < GROUP1_ENDS.getTime() ? 'group1' : 'group2'
  const ends = phase === 'group1' ? GROUP1_ENDS : GROUP2_ENDS
  return { phase, daysLeft: Math.floor((ends.getTime() - 1 - t) / DAY_MS) }
}

export function isWorkPermitWindowOpen(now: Date = new Date()): boolean {
  return workPermitWindow(now) !== null
}

// Below this many days left, the countdown stops being a neutral fact and
// starts being a reason to act today: the hospital's checkup slots are finite
// and the whole cohort renews in the same window.
export const QUEUE_PRESSURE_DAYS = 60

export function isWorkPermitQueueTight({ phase, daysLeft }: WorkPermitWindow): boolean {
  return phase !== 'late' && daysLeft <= QUEUE_PRESSURE_DAYS
}

type BadgeCopy = { badgePrefix: string; badgeSuffix: string; badgeSuffix2: string; badgeGrace: string }

export function workPermitBadge(w: BadgeCopy, { phase, daysLeft }: WorkPermitWindow): string {
  if (phase === 'late') return w.badgeGrace
  return `${w.badgePrefix} ${daysLeft} ${phase === 'group1' ? w.badgeSuffix : w.badgeSuffix2}`
}
