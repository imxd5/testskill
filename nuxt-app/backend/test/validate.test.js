import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../src/utils/api-error.js'
import { parseId, validateAssessment, validateEvaluation } from '../src/utils/validate.js'

const validAssessment = {
  title: 'การประเมินมาตรฐานประจำปี',
  department: 'ฝ่ายพัฒนาระบบ',
  teacherId: 2,
  committeeId: 3,
  status: 'รอดำเนินการ',
  score: null
}

test('accepts a valid assessment and trims text fields', () => {
  const result = validateAssessment({ ...validAssessment, title: ` ${validAssessment.title} ` })
  assert.equal(result.title, validAssessment.title)
  assert.equal(result.score, null)
})

test('rejects missing assignments and out-of-range scores', () => {
  for (const input of [
    { ...validAssessment, title: '  ' },
    { ...validAssessment, teacherId: '' },
    { ...validAssessment, score: 101 },
    { ...validAssessment, score: '  ' },
    { ...validAssessment, score: true }
  ]) {
    assert.throws(() => validateAssessment(input), ApiError)
  }
})

test('requires a score when an evaluation is marked complete', () => {
  assert.throws(() => validateEvaluation({ status: 'เสร็จสิ้น', score: null }), ApiError)
  assert.deepEqual(validateEvaluation({ status: 'เสร็จสิ้น', score: 85 }), { status: 'เสร็จสิ้น', score: 85 })
})

test('validates path ids as positive integers', () => {
  assert.equal(parseId('17'), 17)
  assert.throws(() => parseId('1.5'), ApiError)
  assert.throws(() => parseId('1e2'), ApiError)
  assert.throws(() => parseId('-1'), ApiError)
})
