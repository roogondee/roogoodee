import { createHash, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'

// Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when the variable is
// set on the project. That header is the only accepted proof: the
// `x-vercel-cron` header these routes used to trust can be set by any caller.
// With no secret configured the routes refuse to run (fail closed).
export function isCronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const given = req.headers.get('authorization') || ''
  const a = createHash('sha256').update(given).digest()
  const b = createHash('sha256').update(`Bearer ${secret}`).digest()
  return timingSafeEqual(a, b)
}
