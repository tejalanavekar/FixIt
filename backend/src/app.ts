// Express app with no listener, so tests can mount it with supertest.
// Imported first so Sentry.init() runs before anything else is wired up.
import { Sentry, sentryEnabled } from './config/sentry'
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
import { sharedStore } from './lib/rateLimitStore'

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

if (env.isProduction && !env.redisUrl) {
  console.warn(
    'REDIS_URL is not set: rate limits are counted per process. Running more than one instance multiplies the effective cap.'
  )
}

// Global floor on request volume per IP.
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    store: sharedStore('rl:global:'),
    // A Redis blip would otherwise 500 every request; fail open so rate
    // limiting degrades instead of taking the whole API down with it.
    passOnStoreError: true,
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
if (sentryEnabled) Sentry.setupExpressErrorHandler(app)
app.use(errorHandler)
