import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import pool from './db.js'
import authRouter from './routes/auth.js'
import assessmentRouter from './routes/assessments.js'
import uploadRouter from './routes/uploads.js'
import usersRouter from './routes/users.js'
import workflowRouter from './routes/workflow.js'
import { asyncHandler, errorHandler, sendSuccess } from './utils/response.js'
import { validateAuthConfiguration } from './utils/auth.js'
import { ensureSchema, migrateAssessmentAssignments, seedAssessments, seedUsers } from './seed.js'

const app = express()
const port = Number(process.env.PORT || 4000)
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  }
}))
app.use(express.json({ limit: '1mb' }))

app.get('/health', asyncHandler(async (req, res) => {
  await pool.query('SELECT 1')
  return sendSuccess(res, { database: 'connected' }, 'ระบบพร้อมใช้งาน')
}))
app.use('/auth', authRouter)
app.use('/users', usersRouter)
app.use('/assessments', assessmentRouter)
app.use('/workflow', workflowRouter)
app.use('/uploads', uploadRouter)
app.use((req, res) => res.status(404).json({
  status: 'error',
  message: 'ไม่พบ API ที่เรียกใช้งาน',
  data: null
}))
app.use(errorHandler)

let server

async function start() {
  validateAuthConfiguration()
  await pool.query('SELECT 1')
  await ensureSchema(pool)
  await seedUsers(pool)
  await migrateAssessmentAssignments(pool)
  await seedAssessments(pool)
  server = app.listen(port, () => {
    console.log(`Assessment API listening on http://localhost:${port}`)
  })
}

async function shutdown() {
  if (server) server.close(async () => {
    await pool.end()
    process.exit(0)
  })
  else {
    await pool.end()
    process.exit(0)
  }
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

start().catch(async (error) => {
  console.error('[startup] API initialization failed', error)
  await pool.end()
  process.exitCode = 1
})
