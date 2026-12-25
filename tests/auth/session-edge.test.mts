import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { hasValidSessionSignature, SESSION_MAX_AGE_SECONDS } from '../../src/lib/session-edge.ts'

const NOW = Date.UTC(2026, 11, 25)
const nowSeconds = Math.floor(NOW / 1000)

// Same construction as makeSessionValue() in src/lib/auth.ts.
const cookie = (userId: string, secret: string, issued = nowSeconds) => {
  const payload = `${userId}.${issued}`
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url').slice(0, 32)}`
}

test('a cookie signed the way auth.ts signs it is accepted', async () => {
  const id = '3f1c2a3e-0000-4000-8000-123456789abc'
  assert.equal(await hasValidSessionSignature(cookie(id, 's3cret'), 's3cret', NOW), true)
})

test('a cookie that only has the right shape is rejected', async () => {
  assert.equal(await hasValidSessionSignature('a.b', 's3cret', NOW), false)
  assert.equal(await hasValidSessionSignature(`someone.${nowSeconds}.${'A'.repeat(32)}`, 's3cret', NOW), false)
})

test('a signature made with another secret, or for another user, is rejected', async () => {
  assert.equal(await hasValidSessionSignature(cookie('u1', 'other'), 's3cret', NOW), false)
  const sig = cookie('u1', 's3cret').split('.')[2]
  assert.equal(await hasValidSessionSignature(`u2.${nowSeconds}.${sig}`, 's3cret', NOW), false)
})

test('nothing is valid while no secret is configured', async () => {
  assert.equal(await hasValidSessionSignature(cookie('u1', ''), '', NOW), false)
})

test('a session expires on the server, whatever the browser kept', async () => {
  const fresh = cookie('u1', 's3cret', nowSeconds - SESSION_MAX_AGE_SECONDS + 60)
  const stale = cookie('u1', 's3cret', nowSeconds - SESSION_MAX_AGE_SECONDS - 60)
  assert.equal(await hasValidSessionSignature(fresh, 's3cret', NOW), true)
  assert.equal(await hasValidSessionSignature(stale, 's3cret', NOW), false)
})

test('the issue time is signed, so it cannot be moved forward', async () => {
  const stale = cookie('u1', 's3cret', nowSeconds - SESSION_MAX_AGE_SECONDS - 60)
  const sig = stale.split('.')[2]
  assert.equal(await hasValidSessionSignature(`u1.${nowSeconds}.${sig}`, 's3cret', NOW), false)
})

test('the pre-expiry cookie form (userId.signature) is no longer accepted', async () => {
  const old = `u1.${createHmac('sha256', 's3cret').update('u1').digest('base64url').slice(0, 32)}`
  assert.equal(await hasValidSessionSignature(old, 's3cret', NOW), false)
})
