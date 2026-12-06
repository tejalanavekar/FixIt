import { describe, expect, it } from 'vitest'
import { computeStreakDays } from './sessions.service'

describe('computeStreakDays', () => {
  it('returns 0 with no sessions', () => {
    expect(computeStreakDays([])).toBe(0)
  })

  it('counts a single session today', () => {
    const now = new Date('2026-06-15T12:00:00.000Z')
    expect(computeStreakDays(['2026-06-15T08:00:00.000Z'], now)).toBe(1)
  })

  it('counts consecutive UTC days ending today', () => {
    const now = new Date('2026-06-15T23:00:00.000Z')
    const createdAts = ['2026-06-13T01:00:00.000Z', '2026-06-14T20:00:00.000Z', '2026-06-15T00:05:00.000Z']
    expect(computeStreakDays(createdAts, now)).toBe(3)
  })

  it('stops at a gap instead of counting past it', () => {
    const now = new Date('2026-06-15T12:00:00.000Z')
    // today and two days ago, but nothing yesterday
    const createdAts = ['2026-06-15T01:00:00.000Z', '2026-06-13T01:00:00.000Z']
    expect(computeStreakDays(createdAts, now)).toBe(1)
  })

  it('is 0 when the most recent session was not today', () => {
    const now = new Date('2026-06-15T12:00:00.000Z')
    expect(computeStreakDays(['2026-06-14T12:00:00.000Z'], now)).toBe(0)
  })

  it('keys by the UTC calendar day regardless of time of day', () => {
    // A session one second after UTC midnight is still "today" in UTC — the
    // bug this guards against would have shifted the boundary by the server's
    // local offset and miscounted it as the previous day.
    const now = new Date('2026-06-15T00:30:00.000Z')
    expect(computeStreakDays(['2026-06-15T00:00:01.000Z'], now)).toBe(1)
  })
})
