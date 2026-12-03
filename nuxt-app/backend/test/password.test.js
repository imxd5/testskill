import test from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, verifyPassword } from '../src/utils/password.js'

test('stores a salted scrypt hash and verifies only the matching password', async () => {
  const password = 'Example-Safe-Password-123!'
  const hash = await hashPassword(password)

  assert.match(hash, /^scrypt\$16384\$8\$1\$/)
  assert.equal(hash.includes(password), false)
  assert.equal(await verifyPassword(password, hash), true)
  assert.equal(await verifyPassword('wrong-password', hash), false)
})

test('rejects malformed or unsupported password hashes', async () => {
  assert.equal(await verifyPassword('anything', 'plain-text-password'), false)
})
