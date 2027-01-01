import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto'

// AES-256-GCM application-level encryption for sensitive fields
// (spec §8.2: encrypt STD data at rest).
//
// Envelope format in DB: { _enc: true, v: 1, ct, iv, tag }
// — stored in the same jsonb column so readers can detect and decrypt.

const ALG = 'aes-256-gcm'
const IV_LENGTH = 12

interface EncryptedEnvelope {
  _enc: true
  v: 1
  ct: string
  iv: string
  tag: string
}

let warnedNoKey = false

function getKey(): Buffer | null {
  const raw = process.env.ENCRYPTION_KEY
  if (!raw) return null
  // Accept either 64-char hex (32 bytes) or any passphrase — hash it to 32 bytes.
  if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, 'hex')
  return createHash('sha256').update(raw).digest()
}

export function isEncrypted(v: unknown): v is EncryptedEnvelope {
  return !!(v && typeof v === 'object' && (v as { _enc?: boolean })._enc === true)
}

// One-way hash of a Thai national ID for lookup/dedup without exposing PII in
// an index. Strips non-digits first so formatting differences collapse.
export function hashNationalId(id: string): string {
  const normalized = (id || '').replace(/\D/g, '')
  return createHash('sha256').update(normalized).digest('hex')
}

// Passport (and other alphanumeric) documents share patients.national_id_hash;
// normalize to uppercase alphanumerics instead of digits-only. Existing Thai-ID
// rows keep hashNationalId semantics — never change that function.
export function hashIdentityDoc(doc: string): string {
  const normalized = (doc || '').replace(/[^0-9a-z]/gi, '').toUpperCase()
  return createHash('sha256').update(normalized).digest('hex')
}

export function encryptJson(value: unknown): unknown {
  const key = getKey()
  if (!key) {
    // Fail-open so local/dev works without a key. In production that means
    // sensitive results are being stored unencrypted, so say so loudly
    // (once per instance) instead of silently.
    if (process.env.NODE_ENV === 'production' && !warnedNoKey) {
      warnedNoKey = true
      console.error('encryptJson: ENCRYPTION_KEY is not set — sensitive fields are being stored UNENCRYPTED')
    }
    return value
  }

  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALG, key, iv)
  const plain = Buffer.from(JSON.stringify(value), 'utf8')
  const ct = Buffer.concat([cipher.update(plain), cipher.final()])
  const tag = cipher.getAuthTag()

  const envelope: EncryptedEnvelope = {
    _enc: true,
    v: 1,
    ct: ct.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
  }
  return envelope
}

export function decryptJson(stored: unknown): unknown {
  if (!isEncrypted(stored)) return stored
  const key = getKey()
  if (!key) {
    console.error('decryptJson: ENCRYPTION_KEY not set but row is encrypted')
    return null
  }
  try {
    const decipher = createDecipheriv(ALG, key, Buffer.from(stored.iv, 'base64'))
    decipher.setAuthTag(Buffer.from(stored.tag, 'base64'))
    const plain = Buffer.concat([
      decipher.update(Buffer.from(stored.ct, 'base64')),
      decipher.final(),
    ])
    return JSON.parse(plain.toString('utf8'))
  } catch (err) {
    console.error('decryptJson failed:', err)
    return null
  }
}
