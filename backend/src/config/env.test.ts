import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'

const BASE = { ...process.env }

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  process.env = { ...BASE }
})

describe('env', () => {
  it('fails fast when a required variable is missing', async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    await expect(import('./env')).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/)
  })

  it('defaults the Groq model to a model that is still served', async () => {
    delete process.env.GROQ_MODEL
    const { env } = await import('./env')
    expect(env.groqModel).toBe('openai/gpt-oss-120b')
  })

  it('splits a comma-separated CORS_ORIGIN list', async () => {
    process.env.CORS_ORIGIN = 'https://a.app, https://b.app'
    const { env } = await import('./env')
    expect(env.corsOrigins).toEqual(['https://a.app', 'https://b.app'])
  })
})
