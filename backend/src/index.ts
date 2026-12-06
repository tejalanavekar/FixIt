// Main server entry point: process concerns only, the app lives in app.ts.
import { app } from './app'
import { env } from './config/env'
import { Sentry, sentryEnabled } from './config/sentry'

const server = app.listen(env.port, () => {
  console.log(`Server running on port ${env.port} (${env.nodeEnv})`)
})

// Finish in-flight requests before the platform kills the container on deploy.
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason)
  if (sentryEnabled) Sentry.captureException(reason)
})
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err)
  if (sentryEnabled) Sentry.captureException(err)
  shutdown('uncaughtException')
})
