import { describe, expect, it, vi, beforeEach } from 'vitest'
import request from 'supertest'

// Supabase and Groq are never reached in these tests.
vi.mock('./config/db', () => ({
  supabase: {
    from: () => ({ select: () => ({ limit: () => ({ data: [], error: null }) }) }),
    auth: { getUser: vi.fn() }
  }
}))

vi.mock('./middleware/auth.middleware', () => ({
  requireAuth: (req: any, _res: any, next: any) => {
    req.user = { authId: 'auth-1', email: 'a@b.c', dbId: 'db-1' }
    next()
  }
}))

const generateSandbox = vi.fn()
const regenerateQuiz = vi.fn()
vi.mock('./modules/ai/ai.service', () => ({ generateSandbox, regenerateQuiz }))

const sessionsService = {
  createSession: vi.fn(),
  listSessions: vi.fn(),
  getSessionDetail: vi.fn(),
  updateSessionMeta: vi.fn(),
  deleteSession: vi.fn(),
  updateSandbox: vi.fn(),
  recordAttempt: vi.fn(),
  getProfileStats: vi.fn()
}
vi.mock('./modules/sessions/sessions.service', () => sessionsService)

const { app } = await import('./app')
const { AppError } = await import('./middleware/error.middleware')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('health', () => {
  it('reports ok without touching the database', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
  })
})

describe('unknown routes', () => {
  it('returns 404 JSON, not an HTML stack page', async () => {
    const res = await request(app).get('/api/nope')
    expect(res.status).toBe(404)
    expect(res.body.error).toBe('Not found')
  })
})

describe('POST /api/sandbox/generate', () => {
  it('rejects input shorter than 3 characters', async () => {
    const res = await request(app).post('/api/sandbox/generate').send({ userInput: 'hi' })
    expect(res.status).toBe(400)
    expect(generateSandbox).not.toHaveBeenCalled()
  })

  it('rejects a missing userInput', async () => {
    const res = await request(app).post('/api/sandbox/generate').send({})
    expect(res.status).toBe(400)
  })

  it('returns the generated sandbox', async () => {
    generateSandbox.mockResolvedValue({ title: 'Closures' })
    const res = await request(app).post('/api/sandbox/generate').send({ userInput: 'teach me closures' })
    expect(res.status).toBe(200)
    expect(res.body.sandbox).toEqual({ title: 'Closures' })
    expect(generateSandbox).toHaveBeenCalledWith('teach me closures')
  })

  it('maps an upstream AI failure to its status without leaking details', async () => {
    generateSandbox.mockRejectedValue(new AppError(502, 'The AI service is unavailable. Try again shortly.', 'ai_unavailable'))
    const res = await request(app).post('/api/sandbox/generate').send({ userInput: 'teach me closures' })
    expect(res.status).toBe(502)
    expect(res.body.code).toBe('ai_unavailable')
  })

  it('hides internal error messages behind a generic 500', async () => {
    generateSandbox.mockRejectedValue(new Error('postgres://user:password@host'))
    const res = await request(app).post('/api/sandbox/generate').send({ userInput: 'teach me closures' })
    expect(res.status).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('password')
  })
})

describe('session ownership', () => {
  it('passes the caller user id to updateSandbox so another user cannot write to it', async () => {
    sessionsService.updateSandbox.mockResolvedValue({ id: 'sb-1' })
    const id = '11111111-1111-4111-8111-111111111111'
    const res = await request(app).patch(`/api/sessions/${id}/sandbox`).send({ progress: 50 })
    expect(res.status).toBe(200)
    expect(sessionsService.updateSandbox).toHaveBeenCalledWith(id, 'db-1', { progress: 50 })
  })

  it('passes the caller user id to recordAttempt', async () => {
    sessionsService.recordAttempt.mockResolvedValue(undefined)
    const id = '11111111-1111-4111-8111-111111111111'
    const res = await request(app).post(`/api/sessions/${id}/attempts`).send({ submittedCode: 'x', isCorrect: true })
    expect(res.status).toBe(201)
    expect(sessionsService.recordAttempt).toHaveBeenCalledWith(id, 'db-1', 'x', true)
  })

  it('rejects a non-uuid session id', async () => {
    const res = await request(app).patch('/api/sessions/not-a-uuid/sandbox').send({ progress: 50 })
    expect(res.status).toBe(400)
    expect(sessionsService.updateSandbox).not.toHaveBeenCalled()
  })

  it('returns 404 when the session belongs to someone else', async () => {
    sessionsService.updateSandbox.mockRejectedValue(new AppError(404, 'Session not found'))
    const id = '11111111-1111-4111-8111-111111111111'
    const res = await request(app).patch(`/api/sessions/${id}/sandbox`).send({ progress: 50 })
    expect(res.status).toBe(404)
  })
})

describe('POST /api/sessions', () => {
  it('rejects a payload with no sandbox', async () => {
    const res = await request(app).post('/api/sessions').send({ title: 't', userInput: 'u' })
    expect(res.status).toBe(400)
    expect(sessionsService.createSession).not.toHaveBeenCalled()
  })
})
