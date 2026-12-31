// Verifies the admin session cookie's signature with Web Crypto, so the Edge
// middleware can reject a forged cookie before any page renders. Must stay in
// step with makeSessionValue()/parseSession() in src/lib/auth.ts: the value is
// `userId.issuedAt.signature`, the signature is HMAC-SHA256 of
// `userId.issuedAt` (base64url, first 32 characters), and it is refused once
// older than SESSION_MAX_AGE_SECONDS — tests/auth/session-edge.test.mts
// asserts that.
// No Node imports here: this file is bundled into the Edge runtime.

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Keep equal to SESSION_MAX_AGE_SECONDS in src/lib/auth.ts.
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

export async function hasValidSessionSignature(
  raw: string,
  secret: string,
  now: number = Date.now(),
): Promise<boolean> {
  if (!secret) return false
  const parts = raw.split('.')
  if (parts.length !== 3 || !parts[0] || !parts[2]) return false
  const [id, issued, sig] = parts
  if (!/^\d{1,12}$/.test(issued)) return false
  const age = Math.floor(now / 1000) - Number(issued)
  if (age < -300 || age > SESSION_MAX_AGE_SECONDS) return false
  const userId = `${id}.${issued}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(userId)))
  const expected = toBase64Url(mac).slice(0, 32)
  if (sig.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i)
  return diff === 0
}
