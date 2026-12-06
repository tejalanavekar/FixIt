// Controller layer: validate input -> call AI -> respond.
// Express 5 forwards rejected promises to the error middleware, so thrown
// AppError/ZodError needs no try/catch here.
import { Request, Response } from 'express'
import { z } from 'zod'
import { generateSandbox, regenerateQuiz } from '../ai/ai.service'
import { safeText } from '../../lib/validation'

const GenerateSchema = z.object({
  userInput: safeText(3, 500, 'userInput must be 3-500 characters')
})

const RetryQuizSchema = z.object({
  concept: safeText(1, 200),
  previousQuestion: safeText(1, 1000)
})

export const generate = async (req: Request, res: Response) => {
  const { userInput } = GenerateSchema.parse(req.body)
  const sandbox = await generateSandbox(userInput)
  res.status(200).json({ sandbox })
}

export const retryQuiz = async (req: Request, res: Response) => {
  const { concept, previousQuestion } = RetryQuizSchema.parse(req.body)
  const quiz = await regenerateQuiz(concept, previousQuestion)
  res.status(200).json({ quiz })
}
