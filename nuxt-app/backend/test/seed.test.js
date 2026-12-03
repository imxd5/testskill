import test from 'node:test'
import assert from 'node:assert/strict'
import { seedUsers } from '../src/seed.js'
import { verifyPassword } from '../src/utils/password.js'

test('seeds admin, teacher, and committee accounts with password hashes', async () => {
  const insertedUsers = []
  const pool = {
    async query(sql, values) {
      insertedUsers.push({ sql, values })
      return { rowCount: 1, rows: [] }
    }
  }

  await seedUsers(pool)

  assert.equal(insertedUsers.length, 3)
  assert.deepEqual(insertedUsers.map(({ values }) => values[4]), ['admin', 'teacher', 'committee'])
  for (const { values } of insertedUsers) {
    const [username, passwordHash] = values
    const password = {
      admin: 'AdminPass123!',
      teacher: 'TeacherPass123!',
      committee: 'CommitteePass123!'
    }[username]
    assert.match(passwordHash, /^scrypt\$/)
    assert.notEqual(passwordHash, password)
    assert.equal(await verifyPassword(password, passwordHash), true)
  }
})
