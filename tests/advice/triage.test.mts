import { test } from 'node:test'
import assert from 'node:assert/strict'
import { triage, EMERGENCY_1669_BLOCK } from '../../src/lib/advice/triage.ts'

// The gate is deterministic on purpose, so it can be pinned phrase by phrase.
// Add the phrase here first whenever a real message slips through.

const EMERGENCY = [
  'เจ็บหน้าอก',
  'ปวดหน้าอก ร้าวไปแขน',
  'เจ็บตรงหน้าอกด้านซ้าย',
  'เจ็บอกมาก',
  'แน่นอก หายใจไม่อิ่ม',
  'เหนื่อยหอบ หายใจไม่สะดวก',
  'ลูกหยุดหายใจ',
  'พ่อชักอยู่',
  'อ้วกเป็นเลือด',
  'ไอออกมาเป็นเลือด',
  'แขนซ้ายอ่อนแรง พูดไม่ชัด',
  'ลูกไม่ดิ้นมา 1 วัน',
  'ท้อง 8 เดือน ลูกในท้องดิ้นน้อยลง',
  'I can not breathe',
  'chest pain since this morning',
]

for (const text of EMERGENCY) {
  test(`emergency: ${text}`, () => {
    const r = triage(text)
    assert.equal(r.level, 'emergency')
    assert.ok(r.hardcodedReply?.includes('1669'), 'the reply must surface 1669')
  })
}

const ROUTINE = [
  'ไข้ 2 วัน ปวดหัว เจ็บคอ',
  'ปวดท้องข้างขวา',
  'เป็นหวัด น้ำมูกไหล แน่นอนว่าไม่สบาย',
  'กินอกไก่แล้วปวดท้อง',
  'ไอมีเสมหะมา 3 วัน',
  'ขอบคุณค่ะ',
]

for (const text of ROUTINE) {
  test(`not an emergency: ${text}`, () => {
    const r = triage(text)
    assert.notEqual(r.level, 'emergency')
    assert.equal(r.hardcodedReply, null)
  })
}

test('a self-harm disclosure gets the 1323 reply, never the model', () => {
  const r = triage('ไม่อยากอยู่แล้ว อยากตาย')
  assert.equal(r.flag, 'crisis_self')
  assert.ok(r.hardcodedReply?.includes('1323'))
})

test('an overdose leads with 1669 and still carries 1323', () => {
  const r = triage('กินยานอนหลับหมดแผง')
  assert.equal(r.level, 'emergency')
  assert.ok(r.hardcodedReply?.startsWith(EMERGENCY_1669_BLOCK))
  assert.ok(r.hardcodedReply?.includes('1323'))
})
