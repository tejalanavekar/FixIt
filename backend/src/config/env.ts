import dotenv from 'dotenv'
import { z } from 'zod'

// Tests set their own variables; reading a developer's .env would make them
// pass or fail depending on the machine.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config()
}

// Validated once at boot so a misconfigured deploy fails immediately instead of
// throwing on the first request that touches a missing variable.
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GROQ_API_KEY: z.string().min(1),
  // Groq retired llama-3.3-70b-versatile on 2026-08-16; gpt-oss-120b is its replacement.
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
  // Comma-separated list so staging and production origins can share one deploy.
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  AI_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(30),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  // Optional: without it, rate limits are counted per process, so running more
  // than one instance multiplies the effective cap by the instance count.
  REDIS_URL: z.string().url().optional(),
  // Optional: unset means Sentry stays off (sentry.ts no-ops), not an error.
  SENTRY_DSN: z.string().url().optional()
})

const parsed = EnvSchema.safeParse(process.env)

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')
  throw new Error(`Invalid environment configuration:\n${details}`)
}

const raw = parsed.data

export const env = {
  nodeEnv: raw.NODE_ENV,
  isProduction: raw.NODE_ENV === 'production',
  port: raw.PORT,
  supabaseUrl: raw.SUPABASE_URL,
  supabaseAnonKey: raw.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: raw.SUPABASE_SERVICE_ROLE_KEY,
  groqApiKey: raw.GROQ_API_KEY,
  groqModel: raw.GROQ_MODEL,
  corsOrigins: raw.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
  aiRateLimitPerHour: raw.AI_RATE_LIMIT_PER_HOUR,
  aiTimeoutMs: raw.AI_TIMEOUT_MS,
  redisUrl: raw.REDIS_URL,
  sentryDsn: raw.SENTRY_DSN
}
