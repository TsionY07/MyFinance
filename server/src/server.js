import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import session from 'express-session'
import pgSessionFactory from 'connect-pg-simple'
import helmet from 'helmet'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { pool } from './config/db.js'
import authRoutes from './routes/auth.routes.js'
import accountRoutes from './routes/account.routes.js'
import categoryRoutes from './routes/category.routes.js'
import transactionRoutes from './routes/transaction.routes.js'
import budgetRoutes from './routes/budget.routes.js'
import reportRoutes from './routes/report.routes.js'
import goalRoutes from './routes/goal.routes.js'

const requiredEnv = ['DATABASE_URL', 'SESSION_SECRET']
const missingEnv = requiredEnv.filter((name) => !process.env[name])

if (missingEnv.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnv.join(', ')}`)
}

const app = express()
const port = Number(process.env.PORT || 5000)
const isProduction = process.env.NODE_ENV === 'production'
const PgSession = pgSessionFactory(session)

const allowedOrigins = new Set([
  process.env.CLIENT_URL,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
].filter(Boolean))

function isAllowedOrigin(req, origin) {
  return !origin || allowedOrigins.has(origin) || origin === `${req.protocol}://${req.get('host')}`
}

if (isProduction) {
  app.set('trust proxy', 1)
}

app.use(helmet())
app.use(cors((req, callback) => {
  const origin = req.get('Origin')
  callback(null, {
    credentials: true,
    origin: isAllowedOrigin(req, origin),
  })
}))
app.use((req, res, next) => {
  const origin = req.get('Origin')
  const isReadOnly = ['GET', 'HEAD', 'OPTIONS'].includes(req.method)

  if (!isReadOnly && origin && !isAllowedOrigin(req, origin)) {
    return res.status(403).json({ success: false, message: 'Untrusted request origin' })
  }

  next()
})
app.use(express.json({ limit: '100kb' }))
app.use(async (_req, _res, next) => {
  try {
    await initializeDatabase()
    next()
  } catch (error) {
    next(error)
  }
})
app.use(session({
  store: new PgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: true,
  }),
  secret: process.env.SESSION_SECRET,
  name: 'myfinance.sid',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 1000 * 60 * 60 * 24 * 7,
  },
}))

app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/accounts', accountRoutes)
app.use('/api/v1/categories', categoryRoutes)
app.use('/api/v1/transactions', transactionRoutes)
app.use('/api/v1/budgets', budgetRoutes)
app.use('/api/v1/goals', goalRoutes)
app.use('/api/v1/reports', reportRoutes)

app.get('/api/v1/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ success: true, data: { status: 'ok', database: 'connected' } })
  } catch (error) {
    console.error('Database health check failed:', error.message)
    res.status(503).json({ success: false, message: 'Database unavailable' })
  }
})

let initializationPromise

export async function initializeDatabase() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const currentFile = fileURLToPath(import.meta.url)
      const schemaPath = path.resolve(path.dirname(currentFile), '../db/schema.sql')
      const schema = await fs.readFile(schemaPath, 'utf8')

      await pool.query(schema)
      console.log('PostgreSQL schema initialized')
    })()
  }

  return initializationPromise
}

async function startServer() {
  await initializeDatabase()

  app.listen(port, () => {
    console.log(`MyFinance API listening on http://localhost:${port}`)
  })
}

app.use((err, _req, res, _next) => {
  console.error(err)
  const status = Number.isInteger(err.status) ? err.status : 500
  res.status(status).json({ success: false, message: status === 500 ? 'An unexpected error occurred' : err.message })
})

if (!process.env.VERCEL) {
  startServer().catch((error) => {
    console.error('Failed to initialize MyFinance:', error.message)
    process.exit(1)
  })
}

export default app
