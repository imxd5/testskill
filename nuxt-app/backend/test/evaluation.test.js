import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../src/utils/api-error.js'
import { calculateProgress, calculateWeightedScore, normalizeIndicatorScore } from '../src/utils/evaluation.js'

test('validates yes/no and 1-4 indicator score values', () => {
  assert.equal(normalizeIndicatorScore('yes_no', 'yes'), 'yes')
  assert.equal(normalizeIndicatorScore('scale_1_4', 4), '4')
  assert.throws(() => normalizeIndicatorScore('yes_no', '2'), ApiError)
  assert.throws(() => normalizeIndicatorScore('scale_1_4', 5), ApiError)
})

test('calculates weighted percentages and completion progress', () => {
  const indicators = [
    { id: 1, evaluationType: 'yes_no', weight: 25 },
    { id: 2, evaluationType: 'scale_1_4', weight: 75 }
  ]
  assert.equal(calculateWeightedScore(indicators, [
    { indicatorId: 1, scoreValue: 'yes' },
    { indicatorId: 2, scoreValue: '2' }
  ]), 62.5)
  assert.equal(calculateWeightedScore(indicators, []), null)
  assert.equal(calculateProgress(4, 3), 75)
})
