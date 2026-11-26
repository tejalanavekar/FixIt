import { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { env } from '../config/env'

// Thrown by services/controllers when the failure is the caller's fault and the
// message is safe to show them.
export class AppError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound = (req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found', path: req.originalUrl })
}

export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, code: err.code })
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Invalid request body',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    })
  }

  // Anything else is a bug or an upstream failure: log it with the request that
  // caused it, and never leak the message (it can contain keys or SQL) to clients.
  console.error(
    JSON.stringify({
      level: 'error',
      method: req.method,
      path: req.originalUrl,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined
    })
  )

  res.status(500).json({
    error: 'Internal server error',
    // Detail only in local development: test and production both stay opaque.
    ...(env.nodeEnv === 'development' ? { message: err instanceof Error ? err.message : String(err) } : {})
  })
}
