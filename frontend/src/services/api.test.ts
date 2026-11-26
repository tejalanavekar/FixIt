import { describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'

vi.mock('../lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn(), refreshSession: vi.fn() } }
}))

const { apiErrorMessage } = await import('./api')

const axiosError = (overrides: Partial<AxiosError>) =>
  Object.assign(new AxiosError('boom'), { config: { headers: new AxiosHeaders() } }, overrides) as AxiosError

describe('apiErrorMessage', () => {
  it('prefers the server-sent reason so rate limits are visible to the user', () => {
    const err = axiosError({
      response: { status: 429, data: { error: 'Hourly generation limit reached. Try again later.' } } as never
    })
    expect(apiErrorMessage(err)).toBe('Hourly generation limit reached. Try again later.')
  })

  it('reports a timeout plainly', () => {
    expect(apiErrorMessage(axiosError({ code: 'ECONNABORTED' }))).toBe('That took too long. Please try again.')
  })

  it('reports an unreachable server', () => {
    expect(apiErrorMessage(axiosError({}))).toBe('Cannot reach the server. Check your connection.')
  })

  it('falls back when the server sent no usable message', () => {
    const err = axiosError({ response: { status: 500, data: {} } as never })
    expect(apiErrorMessage(err, 'Failed to generate sandbox.')).toBe('Failed to generate sandbox.')
  })

  it('does not surface a non-axios error message', () => {
    expect(apiErrorMessage(new Error('postgres://user:password@host'))).not.toContain('password')
  })
})
