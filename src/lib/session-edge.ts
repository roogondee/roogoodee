// Verifies the admin session cookie's signature with Web Crypto, so the Edge
// middleware can reject a forged cookie before any page renders. Must stay in
// step with sign() in src/lib/auth.ts (HMAC-SHA256 of the user id, base64url,
// first 32 characters) — tests/auth/session-edge.test.mts asserts that.
// No Node imports here: this file is bundled into the Edge runtime.

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function hasValidSessionSignature(raw: string, secret: string): Promise<boolean> {
  if (!secret) return false
  const parts = raw.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false
  const [userId, sig] = parts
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
