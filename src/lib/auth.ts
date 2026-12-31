import { scrypt, randomBytes, createHmac, timingSafeEqual } from 'crypto'
import { promisify } from 'util'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

const scryptAsync = promisify(scrypt)

export type AdminRole = 'manager' | 'sale' | 'viewer'

export interface SessionUser {
  id: string | null    // null = legacy pseudo-manager (pre-ACL deploy)
  email: string
  name?: string | null
  role: AdminRole
}

// Read-only accounts (e.g. hospital / รพ. staff) may browse the registry and
// monthly summaries but must never create, edit, issue, revoke, import, or
// correct a certificate. Every write route and every write button checks this.
export function canWrite(user: SessionUser | null | undefined): boolean {
  return !!user && user.role !== 'viewer'
}

// ── Password hashing (scrypt, built-in, no native deps) ────────────────
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = (await scryptAsync(password, salt, 64)) as Buffer
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split(':')
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false
  const salt = Buffer.from(saltHex, 'hex')
  const expected = Buffer.from(keyHex, 'hex')
  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer
  if (actual.length !== expected.length) return false
  return timingSafeEqual(actual, expected)
}

// ── Signed session cookie (userId + HMAC) ──────────────────────────────
function sessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.ADMIN_SECRET || ''
}

function sign(value: string): string {
  return createHmac('sha256', sessionSecret()).update(value).digest('base64url').slice(0, 32)
}

// A session is `userId.issuedAt.signature`, where issuedAt is seconds since
// the epoch and the signature covers `userId.issuedAt`. The server refuses it
// after SESSION_MAX_AGE_SECONDS whatever the browser's cookie says: before
// this the value was `userId.signature`, the same string for ever, so a
// cookie copied once stayed valid until the account was disabled. Cookies in
// that older form are refused — staff sign in once more after the deploy.
// src/lib/session-edge.ts repeats this check for the Edge middleware.
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

export function makeSessionValue(userId: string, now: Date = new Date()): string {
  const payload = `${userId}.${Math.floor(now.getTime() / 1000)}`
  return `${payload}.${sign(payload)}`
}

function parseSession(raw: string | undefined): string | null {
  if (!raw) return null
  const parts = raw.split('.')
  if (parts.length !== 3) return null
  const [userId, issued, sig] = parts
  if (!userId || !sig || !/^\d{1,12}$/.test(issued)) return null
  const age = Math.floor(Date.now() / 1000) - Number(issued)
  if (age < -300 || age > SESSION_MAX_AGE_SECONDS) return null
  const expected = sign(`${userId}.${issued}`)
  if (sig.length !== expected.length) return null
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  } catch {
    return null
  }
  return userId
}

// Active user count determines whether legacy ADMIN_SECRET-only login
// still works (bootstrap for first-time deploy).
async function hasAdminUsers(): Promise<boolean> {
  const { count } = await supabaseAdmin
    .from('admin_users')
    .select('id', { count: 'exact', head: true })
    .is('disabled_at', null)
  return (count ?? 0) > 0
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const raw = cookies().get('admin_session')?.value
  if (!raw) return null

  // Legacy format: raw equals ADMIN_SECRET literally (pre-ACL cookies).
  // Only honored while admin_users is empty.
  if (raw === process.env.ADMIN_SECRET) {
    if (await hasAdminUsers()) return null
    return { id: null, email: 'admin@roogondee', role: 'manager' }
  }

  const userId = parseSession(raw)
  if (!userId) return null

  const { data: user } = await supabaseAdmin
    .from('admin_users')
    .select('id, email, name, role, disabled_at')
    .eq('id', userId)
    .maybeSingle()

  if (!user || user.disabled_at) return null
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as AdminRole,
  }
}

export async function requireSessionUser(): Promise<SessionUser | null> {
  return getSessionUser()
}

// Session for everything outside the certificate registry. A viewer account
// belongs to hospital staff and is scoped to reading certificates, so leads,
// lab results, chats, vouchers and publishing treat it as not signed in.
// Use this in every /api/admin route that is not under certs/.
export async function getStaffUser(): Promise<SessionUser | null> {
  const me = await getSessionUser()
  return me && me.role !== 'viewer' ? me : null
}

// Page guard for /admin pages outside the certificate registry. The edge
// middleware only checks the cookie's signature; this is the check that the
// account still exists, is not disabled, and is not a viewer.
export async function requireStaffPage(): Promise<SessionUser> {
  const me = await getSessionUser()
  if (!me) redirect('/admin/login')
  if (me.role === 'viewer') redirect('/admin/certs')
  return me
}

export function requestIp(req: NextRequest): string | undefined {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim()
      || req.headers.get('x-real-ip')
      || undefined
}
