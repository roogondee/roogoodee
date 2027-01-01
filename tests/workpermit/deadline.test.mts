import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isWorkPermitQueueTight, isWorkPermitWindowOpen, workPermitWindow } from '../../src/lib/workpermit/deadline.ts'

const at = (s: string) => new Date(`${s}+07:00`)

test('counts down to 13 ก.พ. 2570 first, reading 0 on the day itself', () => {
  assert.deepEqual(workPermitWindow(at('2026-12-30T09:00:00')), { phase: 'group1', daysLeft: 45 })
  assert.deepEqual(workPermitWindow(at('2027-02-12T09:00:00')), { phase: 'group1', daysLeft: 1 })
  assert.deepEqual(workPermitWindow(at('2027-02-13T00:00:00')), { phase: 'group1', daysLeft: 0 })
  assert.deepEqual(workPermitWindow(at('2027-02-13T23:59:59')), { phase: 'group1', daysLeft: 0 })
})

test('then counts down to 31 มี.ค. 2570', () => {
  assert.deepEqual(workPermitWindow(at('2027-02-14T00:00:00')), { phase: 'group2', daysLeft: 45 })
  assert.deepEqual(workPermitWindow(at('2027-03-31T12:00:00')), { phase: 'group2', daysLeft: 0 })
})

test('stays open for the 45-day late filing, then closes', () => {
  assert.deepEqual(workPermitWindow(at('2027-04-01T00:00:00')), { phase: 'late', daysLeft: 0 })
  assert.equal(isWorkPermitWindowOpen(at('2027-05-15T23:59:59')), true)
  assert.equal(isWorkPermitWindowOpen(at('2027-05-16T00:00:00')), false)
})

test('the queue note never shows in the late phase', () => {
  assert.equal(isWorkPermitQueueTight({ phase: 'group1', daysLeft: 45 }), true)
  assert.equal(isWorkPermitQueueTight({ phase: 'late', daysLeft: 0 }), false)
})
