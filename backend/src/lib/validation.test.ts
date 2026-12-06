import { describe, expect, it } from 'vitest'
import { safeText } from './validation'

describe('safeText', () => {
  it('accepts ordinary text within range', () => {
    expect(safeText(3, 10).parse('hello')).toBe('hello')
  })

  it('strips ANSI/control characters before the length check', () => {
    // \x1B is the escape byte that starts a terminal escape sequence.
    const result = safeText(1, 20).parse('\x1B[31mred\x1B[0m text')
    expect(result).not.toMatch(/\x1B/)
    expect(result).toBe('[31mred[0m text')
  })

  it('rejects input that is only control characters once stripped', () => {
    expect(() => safeText(1, 20).parse('\x00\x01\x02')).toThrow()
  })

  it('rejects input over the max length', () => {
    expect(() => safeText(1, 5).parse('123456')).toThrow()
  })

  it('keeps newlines and tabs', () => {
    expect(safeText(1, 20).parse('line1\n\tline2')).toBe('line1\n\tline2')
  })
})
