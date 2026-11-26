import { describe, expect, it } from 'vitest'
import { sandboxRowToResponse, type SandboxRow } from './session.service'

const row: SandboxRow = {
  id: 'sb-1',
  session_id: 's-1',
  concept: 'closures',
  difficulty: 'beginner',
  estimated_minutes: 10,
  skills: ['js'],
  language: 'javascript',
  broken_code: 'broken',
  current_code: 'in progress',
  solution_code: 'fixed',
  task: 'fix it',
  hints: ['a', 'b', 'c'],
  explanation: 'overview',
  quiz_question: 'why?',
  quiz_options: ['1', '2', '3', '4'],
  quiz_correct_index: 2,
  is_solved: false,
  progress: 50,
  extra_data: { realWorldAnalogy: 'analogy', requestFlow: 'flow', syntaxBreakdown: [{ syntax: 's', explanation: 'e' }] }
}

describe('sandboxRowToResponse', () => {
  it('maps snake_case columns onto the camelCase response shape', () => {
    const result = sandboxRowToResponse(row, 'My session')
    expect(result).toMatchObject({
      title: 'My session',
      conceptOverview: 'overview',
      estimatedMinutes: 10,
      brokenCode: 'broken',
      solutionCode: 'fixed',
      quizCorrectIndex: 2,
      realWorldAnalogy: 'analogy'
    })
  })

  it('survives a row saved before extra_data existed', () => {
    const result = sandboxRowToResponse({ ...row, extra_data: null }, 'My session')
    expect(result.realWorldAnalogy).toBe('')
    expect(result.requestFlow).toBe('')
    expect(result.syntaxBreakdown).toEqual([])
  })
})
