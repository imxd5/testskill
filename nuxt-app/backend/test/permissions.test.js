import test from 'node:test'
import assert from 'node:assert/strict'
import { canAccessAssessment } from '../src/utils/permissions.js'

const assessment = { teacher_id: 2, committee_id: 3 }

test('limits teacher and committee access to their assigned assessment', () => {
  assert.equal(canAccessAssessment({ id: 2, role: 'teacher' }, assessment), true)
  assert.equal(canAccessAssessment({ id: 4, role: 'teacher' }, assessment), false)
  assert.equal(canAccessAssessment({ id: 3, role: 'committee' }, assessment), true)
  assert.equal(canAccessAssessment({ id: 2, role: 'committee' }, assessment), false)
})

test('allows admins to access all assessments and denies missing identities', () => {
  assert.equal(canAccessAssessment({ id: 1, role: 'admin' }, assessment), true)
  assert.equal(canAccessAssessment(null, assessment), false)
  assert.equal(canAccessAssessment({ id: 2, role: 'teacher' }, null), false)
})
