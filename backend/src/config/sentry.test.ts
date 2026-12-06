import { describe, expect, it, afterEach, vi } from 'vitest'

const ORIGINAL_DSN = process.env.SENTRY_DSN

afterEach(() => {
  if (ORIGINAL_DSN === undefined) delete process.env.SENTRY_DSN
  else process.env.SENTRY_DSN = ORIGINAL_DSN
  vi.resetModules()
})

describe('sentryEnabled', () => {
  it('is false and does not throw when SENTRY_DSN is unset', async () => {
    delete process.env.SENTRY_DSN
    vi.resetModules()
    const { sentryEnabled } = await import('./sentry')
    expect(sentryEnabled).toBe(false)
  })

  it('is true when SENTRY_DSN is configured', async () => {
    process.env.SENTRY_DSN = 'https://public@o0.ingest.sentry.io/0'
    vi.resetModules()
    const { sentryEnabled } = await import('./sentry')
    expect(sentryEnabled).toBe(true)
  })
})
