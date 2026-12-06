import * as Sentry from '@sentry/node'
import { env } from './env'

// No-ops everywhere (init, captureException, the Express handler) when
// SENTRY_DSN isn't set, so this is safe to call in every environment.
export const sentryEnabled = Boolean(env.sentryDsn)

if (sentryEnabled) {
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.nodeEnv,
    tracesSampleRate: env.isProduction ? 0.1 : 0
  })
}

export { Sentry }
