import * as Sentry from '@sentry/react'
import { env } from './env'

// No-ops (init, captureException) when VITE_SENTRY_DSN isn't set, so this is
// safe to import and call in every environment.
export const sentryEnabled = Boolean(env.sentryDsn)

if (sentryEnabled) {
  Sentry.init({
    dsn: env.sentryDsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 0
  })
}

export { Sentry }
