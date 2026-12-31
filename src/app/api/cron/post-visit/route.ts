import { NextRequest, NextResponse } from 'next/server'
import { sendEmployerRenewalAlerts, sendRecalls, sendReviewRequests } from '@/lib/growth/post-visit'
import { syncRefVisitsFromCerts } from '@/lib/growth/ref-visits'
import { isCronAuthorized } from '@/lib/cron-auth'

export const runtime = 'nodejs'
export const maxDuration = 60

// Daily 10:00 BKK — review requests, recalls, employer renewal alerts, and
// website-ref-code visits recorded on cert.roogondee.com. Each step runs even
// if an earlier one fails, and reports its own error.
export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const run = async <T,>(fn: () => Promise<T>) => {
    try {
      return await fn()
    } catch (err) {
      console.error('[post-visit]', err)
      return { error: (err as Error).message }
    }
  }

  const reviews = await run(() => sendReviewRequests())
  const recalls = await run(() => sendRecalls())
  const employers = await run(() => sendEmployerRenewalAlerts())
  const refVisits = await run(() => syncRefVisitsFromCerts())
  const failed = [reviews, recalls, employers, refVisits].some(r => 'error' in r)

  return NextResponse.json({ ok: !failed, reviews, recalls, employers, refVisits }, { status: failed ? 500 : 200 })
}
