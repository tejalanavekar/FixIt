import { Router } from 'express'
import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import { requireAuth, AuthedRequest } from '../../middleware/auth.middleware'
import { env } from '../../config/env'
import { sharedStore } from '../../lib/rateLimitStore'
import { generate, retryQuiz } from './sandbox.controller'

const router = Router()

router.use(requireAuth)

// Every call here costs Groq tokens, so the cap is per user, not per IP.
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.aiRateLimitPerHour,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // ipKeyGenerator normalizes IPv6 into a /64 subnet; a bare req.ip lets one
  // client rotate addresses within its own prefix to reset the counter.
  keyGenerator: (req) => (req as AuthedRequest).user?.authId ?? ipKeyGenerator(req.ip ?? 'unknown'),
  store: sharedStore('rl:ai:'),
  // Same reasoning as the global limiter: a Redis blip fails open rather than
  // blocking every sandbox generation.
  passOnStoreError: true,
  message: { error: 'Hourly generation limit reached. Try again later.' }
})

router.post('/generate', aiLimiter, generate)
router.post('/quiz-retry', aiLimiter, retryQuiz)

export default router
