// Controller layer: validate input -> call AI -> respond.
// Express 5 forwards rejected promises to the error middleware, so thrown
// AppError/ZodError needs no try/catch here.
import { Request, Response } from 'express'
import { z } from 'zod'
import { generateSandbox, regenerateQuiz } from '../ai/ai.service'

const GenerateSchema = z.object({
  userInput: z.string().trim().min(3, 'userInput is too short').max(500, 'userInput is too long')
})

const RetryQuizSchema = z.object({
  concept: z.string().trim().min(1).max(200),
  previousQuestion: z.string().trim().min(1).max(1000)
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
