import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

const captureException = vi.fn()
vi.mock('../lib/sentry', () => ({ Sentry: { captureException }, sentryEnabled: true }))

const { ErrorBoundary } = await import('./ErrorBoundary')

const Boom = () => {
  throw new Error('render failed')
}

describe('ErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>
    )
    expect(screen.getByText('all good')).toBeInTheDocument()
  })

  it('shows a recovery screen instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.getByText('Something broke')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  it('reports the caught error to Sentry when enabled', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    captureException.mockClear()
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), expect.anything())
  })
})
