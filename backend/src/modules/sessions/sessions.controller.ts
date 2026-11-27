import { Response } from 'express'
import { z } from 'zod'
import { AuthedRequest } from '../../middleware/auth.middleware'
import * as sessionsService from './sessions.service'

// Express 5 forwards rejected promises to the error middleware, so validation
// and service failures need no try/catch here.

const SandboxPayloadSchema = z.object({
  concept: z.string().min(1),
  difficulty: z.string().min(1),
  estimatedMinutes: z.number(),
  skills: z.array(z.string()).default([]),
  language: z.string().min(1),
  brokenCode: z.string(),
  solutionCode: z.string(),
  task: z.string(),
  hints: z.array(z.string()),
  conceptOverview: z.string(),
  realWorldAnalogy: z.string(),
  requestFlow: z.string(),
  syntaxBreakdown: z.unknown(),
  quizQuestion: z.string(),
  quizOptions: z.array(z.string()),
  quizCorrectIndex: z.number()
})

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  userInput: z.string().trim().min(1).max(500),
  sandbox: SandboxPayloadSchema
})

const UpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    status: z.enum(['in_progress', 'completed', 'gave_up']).optional(),
    bookmarked: z.boolean().optional()
  })
  .refine((v) => Object.keys(v).length > 0, 'No fields to update')

const UpdateSandboxSchema = z
  .object({
    quizQuestion: z.string().optional(),
    quizOptions: z.array(z.string()).length(4).optional(),
    quizCorrectIndex: z.number().min(0).max(3).optional(),
    isSolved: z.boolean().optional(),
    currentCode: z.string().max(100_000).optional(),
    progress: z.number().min(0).max(100).optional()
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'No fields to update')

const AttemptSchema = z.object({
  submittedCode: z.string().min(1).max(100_000),
  isCorrect: z.boolean().default(false)
})

const IdSchema = z.string().uuid('Invalid session id')

export const create = async (req: AuthedRequest, res: Response) => {
  const { title, userInput, sandbox } = CreateSchema.parse(req.body)
  const result = await sessionsService.createSession(req.user!.dbId, title, userInput, sandbox)
  res.status(201).json(result)
}

export const list = async (req: AuthedRequest, res: Response) => {
  const sessions = await sessionsService.listSessions(req.user!.dbId)
  res.json({ sessions })
}

export const getDetail = async (req: AuthedRequest, res: Response) => {
  const result = await sessionsService.getSessionDetail(IdSchema.parse(req.params.id), req.user!.dbId)
  res.json(result)
}

export const update = async (req: AuthedRequest, res: Response) => {
  const updates = UpdateSchema.parse(req.body)
  const session = await sessionsService.updateSessionMeta(IdSchema.parse(req.params.id), req.user!.dbId, updates)
  res.json({ session })
}

export const remove = async (req: AuthedRequest, res: Response) => {
  await sessionsService.deleteSession(IdSchema.parse(req.params.id), req.user!.dbId)
  res.status(204).end()
}

export const updateSandbox = async (req: AuthedRequest, res: Response) => {
  const updates = UpdateSandboxSchema.parse(req.body)
  const sandbox = await sessionsService.updateSandbox(IdSchema.parse(req.params.id), req.user!.dbId, updates)
  res.json({ sandbox })
}

export const submitAttempt = async (req: AuthedRequest, res: Response) => {
  const { submittedCode, isCorrect } = AttemptSchema.parse(req.body)
  await sessionsService.recordAttempt(IdSchema.parse(req.params.id), req.user!.dbId, submittedCode, isCorrect)
  res.status(201).json({ ok: true })
}

export const stats = async (req: AuthedRequest, res: Response) => {
  const profile = await sessionsService.getProfileStats(req.user!.dbId, req.user!.authId)
  res.json(profile)
}

const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')

export const dayActivity = async (req: AuthedRequest, res: Response) => {
  const date = DateSchema.parse(req.params.date)
  const result = await sessionsService.getDayActivity(req.user!.dbId, date)
  res.json(result)
}
