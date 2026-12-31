import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { timingSafeEqual, createHash } from 'crypto'
import { verifyPassword, makeSessionValue, SESSION_MAX_AGE_SECONDS } from '@/lib/auth'
import { checkRateLimit, clientIp } from '@/lib/rate-limit'

function sameSecret(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}

export async function POST(req: NextRequest) {
  // Slows password guessing. Per instance and per IP only (see
  // src/lib/rate-limit.ts), so it is a brake, not a lockout.
  if (!checkRateLimit('admin-login', clientIp(req), 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่' }, { status: 429 })
  }

  const body = await req.json().catch(() => ({})) as { email?: string; password?: string }

  // ── Legacy bootstrap: allow ADMIN_SECRET-only login ONLY while no admin_users exist
  const { count } = await supabaseAdmin
    .from('admin_users')
    .select('id', { count: 'exact', head: true })
    .is('disabled_at', null)
  const legacyMode = (count ?? 0) === 0

  if (legacyMode) {
    const supplied = body.password || ''
    if (!process.env.ADMIN_SECRET || !sameSecret(supplied, process.env.ADMIN_SECRET)) {
      return NextResponse.json({ error: 'รหัสผ่านไม่ถูกต้อง' }, { status: 401 })
    }
    const res = NextResponse.json({ ok: true, legacy: true })
    res.cookies.set('admin_session', process.env.ADMIN_SECRET, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_MAX_AGE_SECONDS,
      path: '/',
    })
    return res
  }

  // ── Normal email + password login
  const email = body.email?.trim().toLowerCase() || ''
  const password = body.password || ''
  if (!email || !password) {
    return NextResponse.json({ error: 'กรุณากรอก email และรหัสผ่าน' }, { status: 400 })
  }

  const { data: user } = await supabaseAdmin
    .from('admin_users')
    .select('id, password_hash, disabled_at')
    .eq('email', email)
    .maybeSingle()

  if (!user || user.disabled_at) {
    return NextResponse.json({ error: 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง' }, { status: 401 })
  }

  const ok = await verifyPassword(password, user.password_hash)
  if (!ok) return NextResponse.json({ error: 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง' }, { status: 401 })

  await supabaseAdmin
    .from('admin_users')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', user.id)

  const res = NextResponse.json({ ok: true })
  res.cookies.set('admin_session', makeSessionValue(user.id), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: '/',
  })
  return res
}
