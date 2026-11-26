// Express app with no listener, so tests can mount it with supertest.
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { env } from './config/env'
import { supabase } from './config/db'
import sandboxRoutes from './modules/sandbox/sandbox.routes'
import sessionsRoutes from './modules/sessions/sessions.routes'
import profileRoutes from './modules/profile/profile.routes'
import { errorHandler, notFound } from './middleware/error.middleware'

export const app = express()

// Behind Render/Railway/Fly load balancers the client IP arrives in
// X-Forwarded-For; without this the rate limiter sees one proxy IP for everyone.
app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use(helmet())
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true
  })
)
// Sandbox payloads carry generated code; 256kb is generous and caps abuse.
app.use(express.json({ limit: '256kb' }))

// Global floor on request volume per IP.
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, slow down' }
  })
)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() })
})

// Readiness probe: separate from liveness so a Supabase outage does not make the
// orchestrator kill an otherwise healthy process.
app.get('/api/health/ready', async (_req, res) => {
  try {
    const { error } = await supabase.from('users').select('id').limit(1)
    if (error) throw error
    res.json({ status: 'ok', database: 'connected' })
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' })
  }
})

app.use('/api/sandbox', sandboxRoutes)
app.use('/api/sessions', sessionsRoutes)
app.use('/api/me', profileRoutes)

app.use(notFound)
app.use(errorHandler)
