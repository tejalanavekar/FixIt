import { describe, expect, it, vi, beforeEach } from 'vitest'

const create = vi.fn()
vi.mock('openai', () => ({
  default: class {
    chat = { completions: { create } }
  }
}))

const { generateSandbox, regenerateQuiz } = await import('./ai.service')
const { env } = await import('../../config/env')

const validSandbox = {
  title: 'Closures',
  language: 'javascript',
  concept: 'closures',
  difficulty: 'beginner',
  estimatedMinutes: 10,
  conceptOverview: 'o',
  realWorldAnalogy: 'a',
  requestFlow: 'f',
  syntaxBreakdown: [{ syntax: 's', explanation: 'e' }],
  brokenCode: 'broken',
  task: 't',
  hints: ['1', '2', '3'],
  solutionCode: 'fixed',
  quizQuestion: 'q',
  quizOptions: ['a', 'b', 'c', 'd'],
  quizCorrectIndex: 1
}

const reply = (content: string) => ({ choices: [{ message: { content } }] })

beforeEach(() => {
  create.mockReset()
})

describe('generateSandbox', () => {
  it('calls the configured Groq model, not the retired llama id', async () => {
    create.mockResolvedValue(reply(JSON.stringify(validSandbox)))
    await generateSandbox('closures')
    expect(create.mock.calls[0][0].model).toBe(env.groqModel)
    expect(env.groqModel).not.toBe('llama-3.3-70b-versatile')
  })

  it('validates and defaults optional fields', async () => {
    create.mockResolvedValue(reply(JSON.stringify(validSandbox)))
    const result = await generateSandbox('closures')
    expect(result.skills).toEqual([])
    expect(result.quizCorrectIndex).toBe(1)
  })

  it('rejects output missing required fields', async () => {
    create.mockResolvedValue(reply(JSON.stringify({ title: 'only a title' })))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ status: 502, code: 'ai_schema_mismatch' })
  })

  it('rejects output with the wrong number of hints', async () => {
    create.mockResolvedValue(reply(JSON.stringify({ ...validSandbox, hints: ['1'] })))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ code: 'ai_schema_mismatch' })
  })

  it('rejects non-JSON output', async () => {
    create.mockResolvedValue(reply('```json not really'))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ code: 'ai_invalid_json' })
  })

  it('rejects an empty completion', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: '' } }] })
    await expect(generateSandbox('closures')).rejects.toMatchObject({ code: 'ai_empty_response' })
  })

  it('surfaces a 429 from Groq as a retryable client error', async () => {
    create.mockRejectedValue(Object.assign(new Error('rate limited'), { status: 429 }))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ status: 429, code: 'ai_rate_limited' })
  })

  it('reports a retired or unknown model id as unavailable', async () => {
    create.mockRejectedValue(Object.assign(new Error('model_decommissioned'), { status: 404 }))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ status: 503, code: 'ai_model_unavailable' })
  })

  it('never puts the upstream message in the client error', async () => {
    create.mockRejectedValue(Object.assign(new Error('Invalid API Key gsk_secret'), { status: 401 }))
    await expect(generateSandbox('closures')).rejects.toMatchObject({ status: 502 })
    await expect(generateSandbox('closures')).rejects.not.toMatchObject({ message: expect.stringContaining('gsk_') })
  })
})

describe('regenerateQuiz', () => {
  it('returns a validated quiz', async () => {
    create.mockResolvedValue(
      reply(JSON.stringify({ quizQuestion: 'q', quizOptions: ['a', 'b', 'c', 'd'], quizCorrectIndex: 3 }))
    )
    const quiz = await regenerateQuiz('closures', 'old question')
    expect(quiz.quizCorrectIndex).toBe(3)
  })

  it('rejects an out-of-range correct index', async () => {
    create.mockResolvedValue(
      reply(JSON.stringify({ quizQuestion: 'q', quizOptions: ['a', 'b', 'c', 'd'], quizCorrectIndex: 9 }))
    )
    await expect(regenerateQuiz('closures', 'old')).rejects.toMatchObject({ code: 'ai_schema_mismatch' })
  })
})
