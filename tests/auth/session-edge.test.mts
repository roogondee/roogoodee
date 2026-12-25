import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { hasValidSessionSignature } from '../../src/lib/session-edge.ts'

// Same construction as sign() in src/lib/auth.ts.
const cookie = (userId: string, secret: string) =>
  `${userId}.${createHmac('sha256', secret).update(userId).digest('base64url').slice(0, 32)}`

test('a cookie signed the way auth.ts signs it is accepted', async () => {
  const id = '3f1c2a3e-0000-4000-8000-123456789abc'
  assert.equal(await hasValidSessionSignature(cookie(id, 's3cret'), 's3cret'), true)
})

test('a cookie that only has the right shape is rejected', async () => {
  assert.equal(await hasValidSessionSignature('a.b', 's3cret'), false)
  assert.equal(await hasValidSessionSignature('someone.' + 'A'.repeat(32), 's3cret'), false)
})

test('a signature made with another secret, or for another user, is rejected', async () => {
  assert.equal(await hasValidSessionSignature(cookie('u1', 'other'), 's3cret'), false)
  const [, sig] = cookie('u1', 's3cret').split('.')
  assert.equal(await hasValidSessionSignature(`u2.${sig}`, 's3cret'), false)
})

test('nothing is valid while no secret is configured', async () => {
  assert.equal(await hasValidSessionSignature(cookie('u1', ''), ''), false)
})
