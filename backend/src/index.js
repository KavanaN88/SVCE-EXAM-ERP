/**
 * index.js — SVCE Exam ERP API server entry point.
 *
 * Base URL: http://localhost:<PORT>/api/v1
 */
require('dotenv').config()

const express    = require('express')
const cors       = require('cors')
const swaggerUi  = require('swagger-ui-express')
const swaggerSpec = require('./swagger')

const { initSchema }   = require('./db/schema')
const { seed }         = require('./db/seed')
const { errorHandler } = require('./middleware/errorHandler')

const authRouter        = require('./routes/auth')
const dashboardRouter   = require('./routes/dashboard')
const feesRouter        = require('./routes/fees')
const eligibilityRouter         = require('./routes/eligibility')
const eligibilityWorkflowRouter = require('./routes/eligibilityWorkflow')
const hallticketRouter          = require('./routes/hallticket')
const metaRouter        = require('./routes/meta')
const adminRouter       = require('./routes/admin')
const settingsRouter    = require('./routes/settings')

const PORT    = Number(process.env.PORT || 8080)
const ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(s => s.trim())

const app = express()

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: ORIGINS, credentials: true }))
app.use(express.json())

// ── Swagger UI (interactive API tester) ───────────────────────────────────────
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'SVCE Exam ERP – API Docs',
  swaggerOptions: { defaultModelsExpandDepth: -1, docExpansion: 'list' },
}))

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/v1/auth',         authRouter)
app.use('/api/v1/dashboard',    dashboardRouter)
app.use('/api/v1/fees',         feesRouter)
app.use('/api/v1/eligibility',           eligibilityRouter)
app.use('/api/v1/eligibility-workflow',  eligibilityWorkflowRouter)
app.use('/api/v1/hallticket',   hallticketRouter)
app.use('/api/v1/meta',         metaRouter)
app.use('/api/v1/admin',        adminRouter)
app.use('/api/v1/settings',     settingsRouter)

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime() }))

// 404 for any unknown route under /api
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: 'The requested API endpoint does not exist.' })
})

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorHandler)

// ── Boot ──────────────────────────────────────────────────────────────────────
async function start() {
  try {
    console.log('[server] initialising database schema …')
    await initSchema()
    console.log('[server] schema ready. seeding …')
    await seed()
    app.listen(PORT, () => {
      console.log(`[server] SVCE Exam ERP API running at http://localhost:${PORT}/api/v1`)
      console.log(`[server] Swagger UI (API tester) → http://localhost:${PORT}/api/docs`)
      console.log('[server] CORS allowed origins:', ORIGINS.join(', '))
    })
  } catch (err) {
    console.error('[server] startup error:', err.message)
    process.exit(1)
  }
}

start()
