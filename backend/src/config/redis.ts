import Redis from 'ioredis'
import { env } from './env'

// Shared by every rate limiter, so they open one connection instead of one
// each. null when REDIS_URL isn't set — callers fall back to per-process
// memory, which is fine for local dev and a single instance.
export const redis = env.redisUrl
  ? new Redis(env.redisUrl, { maxRetriesPerRequest: 1, lazyConnect: true })
  : null

redis?.on('error', (err) => {
  console.error(JSON.stringify({ level: 'error', scope: 'redis', message: err.message || String(err) }))
})
