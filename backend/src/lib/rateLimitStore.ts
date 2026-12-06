import { RedisStore } from 'rate-limit-redis'
import { redis } from '../config/redis'

/**
 * A store shared across instances when REDIS_URL is configured, so the limit
 * is enforced on total traffic rather than per process (running N instances
 * would otherwise multiply the effective cap by N). Returns undefined when no
 * Redis is configured, which makes express-rate-limit use its built-in
 * in-memory store — correct for local dev and a single instance.
 */
export function sharedStore(prefix: string): RedisStore | undefined {
  const client = redis
  if (!client) return undefined
  return new RedisStore({
    prefix,
    sendCommand: (command: string, ...args: string[]) => client.call(command, ...args) as ReturnType<RedisStore['sendCommand']>
  })
}
