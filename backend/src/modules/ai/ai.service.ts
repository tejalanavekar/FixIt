// Groq-hosted chat completions, parsed and schema-validated before use.
import OpenAI from 'openai'
import { z } from 'zod'
import { env } from '../../config/env'
import { AppError } from '../../middleware/error.middleware'
import { SANDBOX_SYSTEM_PROMPT, userPrompt, QUIZ_RETRY_SYSTEM_PROMPT, quizRetryPrompt } from './ai.prompts'

export const openai = new OpenAI({
  apiKey: env.groqApiKey,
  baseURL: 'https://api.groq.com/openai/v1',
  timeout: env.aiTimeoutMs,
  maxRetries: 2
})

const SyntaxBreakdownSchema = z.object({
  syntax: z.string(),
  explanation: z.string()
})

const SandboxSchema = z.object({
  title: z.string(),
  language: z.string(),
  concept: z.string(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  estimatedMinutes: z.number(),
  conceptOverview: z.string(),
  realWorldAnalogy: z.string(),
  requestFlow: z.string(),
  syntaxBreakdown: z.array(SyntaxBreakdownSchema),
  brokenCode: z.string(),
  task: z.string(),
  hints: z.array(z.string()).length(3),
  solutionCode: z.string(),
  quizQuestion: z.string(),
  quizOptions: z.array(z.string()).length(4),
  quizCorrectIndex: z.number().min(0).max(3),
  skills: z.array(z.string()).optional().default([])
})

export type SandboxData = z.infer<typeof SandboxSchema>

const QuizRetrySchema = z.object({
  quizQuestion: z.string(),
  quizOptions: z.array(z.string()).length(4),
  quizCorrectIndex: z.number().min(0).max(3)
})

export type QuizRetryData = z.infer<typeof QuizRetrySchema>

/**
 * One JSON-mode completion, parsed and validated. Every upstream or
 * malformed-output failure becomes an AppError with a client-safe message.
 */
async function completeJson<T extends z.ZodTypeAny>(
  systemPrompt: string,
  prompt: string,
  schema: T,
  maxTokens: number
): Promise<z.infer<T>> {
  let completion
  try {
    completion = await openai.chat.completions.create({
      model: env.groqModel,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: maxTokens
    })
  } catch (err) {
    const status = (err as { status?: number }).status
    console.error(JSON.stringify({ level: 'error', scope: 'groq', model: env.groqModel, status, message: (err as Error).message }))
    if (status === 429) throw new AppError(429, 'The AI service is busy. Try again in a moment.', 'ai_rate_limited')
    if (status === 404) throw new AppError(503, 'The configured AI model is unavailable.', 'ai_model_unavailable')
    throw new AppError(502, 'The AI service is unavailable. Try again shortly.', 'ai_unavailable')
  }

  const rawContent = completion.choices[0]?.message?.content
  if (!rawContent) {
    throw new AppError(502, 'The AI service returned an empty response.', 'ai_empty_response')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawContent)
  } catch {
    throw new AppError(502, 'The AI service returned malformed output. Try again.', 'ai_invalid_json')
  }

  const result = schema.safeParse(parsed)
  if (!result.success) {
    console.error(JSON.stringify({ level: 'error', scope: 'groq', issue: 'schema_mismatch', issues: result.error.issues }))
    throw new AppError(502, 'The AI response was incomplete. Try again.', 'ai_schema_mismatch')
  }

  return result.data
}

export const generateSandbox = (userInput: string): Promise<SandboxData> =>
  completeJson(SANDBOX_SYSTEM_PROMPT, userPrompt(userInput), SandboxSchema, 4000)

export const regenerateQuiz = (concept: string, previousQuestion: string): Promise<QuizRetryData> =>
  completeJson(QUIZ_RETRY_SYSTEM_PROMPT, quizRetryPrompt(concept, previousQuestion), QuizRetrySchema, 800)
