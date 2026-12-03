import { hashPassword } from './utils/password.js'
import { readFile } from 'node:fs/promises'

const seedAccounts = [
  {
    role: 'admin',
    username: 'ADMIN_USERNAME',
    password: 'ADMIN_PASSWORD',
    fullName: 'ADMIN_NAME',
    email: 'ADMIN_EMAIL',
    defaults: ['admin', 'AdminPass123!', 'ผู้ดูแลระบบ', 'admin@example.com']
  },
  {
    role: 'teacher',
    username: 'TEACHER_USERNAME',
    password: 'TEACHER_PASSWORD',
    fullName: 'TEACHER_NAME',
    email: 'TEACHER_EMAIL',
    defaults: ['teacher', 'TeacherPass123!', 'ครูตัวอย่าง', 'teacher@example.com']
  },
  {
    role: 'committee',
    username: 'COMMITTEE_USERNAME',
    password: 'COMMITTEE_PASSWORD',
    fullName: 'COMMITTEE_NAME',
    email: 'COMMITTEE_EMAIL',
    defaults: ['committee', 'CommitteePass123!', 'กรรมการตัวอย่าง', 'committee@example.com']
  }
]

function getAccount(account) {
  const [defaultUsername, defaultPassword, defaultName, defaultEmail] = account.defaults
  const configuredValues = [
    process.env[account.username],
    process.env[account.password],
    process.env[account.fullName],
    process.env[account.email]
  ]
  if (process.env.NODE_ENV === 'production' && configuredValues.some((value) => !value?.trim())) {
    throw new Error(`กำหนด ${account.username}, ${account.password}, ${account.fullName} และ ${account.email} ใน production`)
  }
  const user = {
    role: account.role,
    username: (process.env[account.username] || defaultUsername).trim(),
    password: process.env[account.password] || defaultPassword,
    fullName: (process.env[account.fullName] || defaultName).trim(),
    email: (process.env[account.email] || defaultEmail).trim()
  }

  if (user.password.length < 12) {
    throw new Error(`${account.password} ต้องมีความยาวอย่างน้อย 12 ตัวอักษร`)
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
    throw new Error(`${account.email} ต้องเป็นอีเมลที่ถูกต้อง`)
  }
  return user
}

export async function seedUsers(pool) {
  const users = seedAccounts.map(getAccount)
  if (new Set(users.map((user) => user.username)).size !== users.length) {
    throw new Error('ชื่อผู้ใช้เริ่มต้นของแต่ละบทบาทต้องไม่ซ้ำกัน')
  }
  if (new Set(users.map((user) => user.email)).size !== users.length) {
    throw new Error('อีเมลของบัญชีเริ่มต้นแต่ละบทบาทต้องไม่ซ้ำกัน')
  }
  for (const user of users) {
    if (user.username.length > 80 || user.fullName.length > 120) {
      throw new Error(`ข้อมูลบัญชี ${user.role} ยาวเกินกว่าที่ระบบรองรับ`)
    }
  }

  for (const user of users) {
    const passwordHash = await hashPassword(user.password)
    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, email, role, must_change_password)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         username = VALUES(username),
         must_change_password = IF(VALUES(role) = 'admin', FALSE, must_change_password)`,
      [user.username, passwordHash, user.fullName, user.email, user.role, user.role !== 'admin']
    )
  }
}

export async function ensureSchema(pool) {
  await pool.query('SET NAMES utf8mb4')
  const schema = await readFile(new URL('../../database/init.sql', import.meta.url), 'utf8')
  const statements = schema.split(';').map((statement) => statement.trim()).filter(Boolean)
  for (const statement of statements) {
    await pool.query(statement)
  }

  const columns = [
    ['users', 'must_change_password', 'BOOLEAN NOT NULL DEFAULT TRUE'],
    ['users', 'phone', 'VARCHAR(30) NULL'],
    ['users', 'job_title', 'VARCHAR(120) NULL'],
    ['users', 'department', 'VARCHAR(100) NULL'],
    ['assessments', 'period_start', 'DATE NULL'],
    ['assessments', 'period_end', 'DATE NULL'],
    ['uploaded_files', 'indicator_id', 'INT UNSIGNED NULL'],
    ['uploaded_files', 'uploaded_by_user_id', 'INT UNSIGNED NULL'],
    ['uploaded_files', 'category', "VARCHAR(20) NOT NULL DEFAULT 'evidence'"]
  ]
  for (const [table, column, definition] of columns) {
    const [existing] = await pool.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
      [table, column]
    )
    if (!existing.length) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`)
    }
  }
}

export async function migrateAssessmentAssignments(pool) {
  const [users] = await pool.query(
    `SELECT id, role FROM users
     WHERE is_active = TRUE AND role IN ('teacher', 'committee')`
  )
  const teacher = users.find((user) => user.role === 'teacher')
  const committee = users.find((user) => user.role === 'committee')
  if (!teacher || !committee) throw new Error('ต้องมีบัญชีครูและกรรมการที่ใช้งานได้ก่อนกำหนดผู้รับการประเมิน')

  const [legacyEmailColumn] = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'assessments'
       AND column_name = 'owner_email'`
  )
  if (legacyEmailColumn.length) {
    await pool.query(
      `UPDATE assessments AS assessment
       JOIN users AS teacher
         ON assessment.owner_email = teacher.email AND teacher.role = 'teacher'
       SET assessment.teacher_id = teacher.id
       WHERE assessment.teacher_id IS NULL`
    )
  }
  await pool.query('UPDATE assessments SET teacher_id = ? WHERE teacher_id IS NULL', [teacher.id])
  await pool.query('UPDATE assessments SET committee_id = ? WHERE committee_id IS NULL', [committee.id])
  await pool.query(
    `INSERT INTO committee_assignments (assessment_id, committee_id, committee_role)
     SELECT a.id, a.committee_id, 'chair'
     FROM assessments a
     WHERE NOT EXISTS (
       SELECT 1 FROM committee_assignments ca
       WHERE ca.assessment_id = a.id AND ca.committee_id = a.committee_id
     )`
  )
}

export async function seedAssessments(pool) {
  const [users] = await pool.query(
    `SELECT id, role, email FROM users
     WHERE is_active = TRUE AND role IN ('teacher', 'committee')`
  )
  const teacher = users.find((user) => user.role === 'teacher')
  const committee = users.find((user) => user.role === 'committee')
  if (!teacher || !committee) throw new Error('ต้องมีบัญชีครูและกรรมการที่ใช้งานได้ก่อนสร้างแบบประเมินตัวอย่าง')

  const client = await pool.getConnection()
  try {
    await client.beginTransaction()
    const [existing] = await client.query('SELECT 1 FROM assessments LIMIT 1')
    if (existing.length) {
      await client.commit()
      return
    }

    const samples = [
      ['ประเมินมาตรฐานการให้บริการ ประจำปี 2569', 'ฝ่ายพัฒนาระบบ', 'เสร็จสิ้น', 92],
      ['ติดตามคุณภาพการดำเนินงาน ไตรมาส 4', 'สำนักบริหารงาน', 'กำลังประเมิน', 76],
      ['ประเมินความพร้อมด้านดิจิทัล', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'รอดำเนินการ', null],
      ['แบบประเมินความพึงพอใจผู้รับบริการ', 'ฝ่ายบริการประชาชน', 'กำลังประเมิน', 84],
      ['ตรวจสอบมาตรฐานความปลอดภัยข้อมูล', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'เสร็จสิ้น', 96]
    ]

    for (const [title, department, status, score] of samples) {
      await client.query(
        `INSERT INTO assessments
          (title, department, owner_email, teacher_id, committee_id, status, score)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [title, department, teacher.email, teacher.id, committee.id, status, score]
      )
    }
    await client.commit()
  } catch (error) {
    await client.rollback()
    throw error
  } finally {
    client.release()
  }
}
