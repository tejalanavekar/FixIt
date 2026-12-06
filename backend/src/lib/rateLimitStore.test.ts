import { describe, expect, it, afterEach, vi } from 'vitest'

const ORIGINAL_REDIS_URL = process.env.REDIS_URL

afterEach(() => {
  if (ORIGINAL_REDIS_URL === undefined) delete process.env.REDIS_URL
  else process.env.REDIS_URL = ORIGINAL_REDIS_URL
  vi.resetModules()
})

describe('sharedStore', () => {
  it('falls back to undefined (in-memory) when REDIS_URL is not set', async () => {
    delete process.env.REDIS_URL
    vi.resetModules()
    const { sharedStore } = await import('./rateLimitStore')
    expect(sharedStore('rl:test:')).toBeUndefined()
  })

  it('returns a Redis-backed store when REDIS_URL is configured', async () => {
    process.env.REDIS_URL = 'redis://localhost:6379'
    vi.resetModules()
    const { sharedStore } = await import('./rateLimitStore')
    // lazyConnect means this never opens a real socket during the test.
    const store = sharedStore('rl:test:')
    expect(store).toBeDefined()
  })
})
