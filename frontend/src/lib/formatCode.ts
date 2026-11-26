/**
 * A small safety net for sandbox code that comes back from the AI as one
 * long line (it's supposed to be multi-line, but an occasional response
 * isn't). This never touches code that's already laid out across lines —
 * only code that looks minified gets reformatted, so a user's own edits or
 * already-well-formatted code are never rewritten.
 *
 * This is a heuristic bracket/semicolon re-indenter, not a real parser. It's
 * good enough to turn "one giant line" into something readable; it isn't
 * meant to match a real formatter's output exactly.
 */

const NEEDS_REFORMAT_LINE_LENGTH = 100

export function looksMinified(code: string): boolean {
  const lines = code.split('\n')
  if (lines.length > 2) return false
  return code.length > NEEDS_REFORMAT_LINE_LENGTH
}

export function reformatIfMinified(code: string): string {
  if (!looksMinified(code)) return code

  let out = ''
  let indent = 0
  let parenDepth = 0
  let inString: '"' | "'" | '`' | null = null
  let inLineComment = false
  let inBlockComment = false
  // A line break we've decided on but not written yet — written (at
  // whatever the indent level is *then*) right before the next real
  // character, so a bracket that changes the indent level before that
  // point is reflected correctly instead of using a stale indent.
  let pendingBreak = false

  const indentStr = () => '  '.repeat(Math.max(0, indent))
  const flush = () => {
    if (!pendingBreak) return
    out = out.replace(/[ \t]+$/, '')
    out += '\n' + indentStr()
    pendingBreak = false
  }
  const emit = (s: string) => {
    flush()
    out += s
  }
  const breakLine = () => {
    pendingBreak = true
  }

  for (let i = 0; i < code.length; i++) {
    const c = code[i]
    const next = code[i + 1]

    if (inLineComment) {
      emit(c)
      if (c === '\n') inLineComment = false
      continue
    }
    if (inBlockComment) {
      emit(c)
      if (c === '*' && next === '/') {
        out += next
        i++
        inBlockComment = false
      }
      continue
    }
    if (inString) {
      emit(c)
      if (c === '\\') {
        out += next ?? ''
        i++
      } else if (c === inString) {
        inString = null
      }
      continue
    }

    if (c === '"' || c === "'" || c === '`') {
      inString = c
      emit(c)
      continue
    }
    if (c === '/' && next === '/') {
      inLineComment = true
      emit(c)
      continue
    }
    if (c === '/' && next === '*') {
      inBlockComment = true
      emit(c)
      continue
    }

    if (c === '(' || c === '[') {
      if (c === '(') parenDepth++
      emit(c)
      continue
    }
    if (c === ')' || c === ']') {
      if (c === ')') parenDepth = Math.max(0, parenDepth - 1)
      emit(c)
      continue
    }

    if (c === '{') {
      emit(c)
      indent++
      if (next && next !== '\n' && next !== '}') breakLine()
      continue
    }
    if (c === '}') {
      indent = Math.max(0, indent - 1)
      if (out.length > 0) breakLine()
      emit(c)
      continue
    }
    if (c === ';') {
      emit(c)
      if (parenDepth === 0 && next && next !== '\n') breakLine()
      continue
    }
    if (c === ' ' && pendingBreak) {
      // Skip the model's original spacing right after a break we're about
      // to take — indentStr() supplies ours once a real character lands.
      continue
    }

    emit(c)
  }

  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
