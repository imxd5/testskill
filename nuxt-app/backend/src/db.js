import mysql from 'mysql2/promise'

const databaseUrl = new URL(
  process.env.DATABASE_URL || 'mysql://assessment:assessment_dev@localhost:3306/assessment_db'
)

const pool = mysql.createPool({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: decodeURIComponent(databaseUrl.pathname.slice(1)),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  timezone: 'Z'
})

export default pool
