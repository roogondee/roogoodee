// Best-effort per-IP rate limiter for public POST endpoints that cost money
// (an Anthropic call) or make noise (a push into the sales LINE group).
//
// Same tradeoff as src/lib/advice/rate-limit.ts: the counters live in memory,
// so the limit holds per serverless instance, not globally. It stops a plain
// loop from one machine; it is not a hard boundary. Move to a shared store if
// real abuse shows up.

const buckets = new Map<string, number[]>()
let lastSweep = 0

export function checkRateLimit(
  bucket: string,
  ip: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec?: number } {
  if (!ip) return { allowed: true } // no IP header — fail open rather than block real visitors

  const now = Date.now()
  if (now - lastSweep > 10 * 60 * 1000) {
    lastSweep = now
    for (const [key, stamps] of Array.from(buckets.entries())) {
      if (stamps.every(t => now - t > 60 * 60 * 1000)) buckets.delete(key)
    }
  }

  const key = `${bucket}:${ip}`
  const stamps = (buckets.get(key) ?? []).filter(t => now - t < windowMs)
  if (stamps.length >= limit) {
    buckets.set(key, stamps)
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - stamps[0])) / 1000) }
  }
  stamps.push(now)
  buckets.set(key, stamps)
  return { allowed: true }
}

export function clientIp(req: { headers: { get(name: string): string | null } }): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
}
