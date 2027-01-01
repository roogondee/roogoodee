import { NextRequest, NextResponse } from 'next/server'
import { runDueEnrollments } from '@/lib/crm/sequences'
import { isCronAuthorized } from '@/lib/cron-auth'

export const runtime = 'nodejs'
export const maxDuration = 60

// Advances due nurture enrollments: drafts + sends the next step per contact,
// honouring channel rules + PDPA consent (see sendToContact). Stop conditions
// (reply / booking / opt-out) are applied elsewhere via stopEnrollments().
export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const result = await runDueEnrollments()
  return NextResponse.json({ ok: true, ...result })
}
