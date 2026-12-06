import { z } from 'zod'

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g

/**
 * Text that gets sent to the LLM or stored and re-displayed. Strips ASCII
 * control characters (keeps \n and \t) before the length check, so someone
 * can't pad out an escape-sequence payload (log/terminal injection) in the
 * unused space of a field that's otherwise within its length cap.
 */
export function safeText(min: number, max: number, message?: string) {
  return z
    .string()
    .transform((s) => s.replace(CONTROL_CHARS, ''))
    .pipe(z.string().trim().min(min, message).max(max, message))
}
