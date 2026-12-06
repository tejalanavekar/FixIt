import { supabase } from '../../config/db'
import { AppError } from '../../middleware/error.middleware'

interface SandboxPayload {
  concept: string
  difficulty: string
  estimatedMinutes: number
  skills: string[]
  language: string
  brokenCode: string
  solutionCode: string
  task: string
  hints: string[]
  conceptOverview: string
  realWorldAnalogy: string
  requestFlow: string
  syntaxBreakdown: unknown
  quizQuestion: string
  quizOptions: string[]
  quizCorrectIndex: number
}

// sandboxes(concept, language) embeds as an array or a single object depending on the
// PostgREST relationship Supabase infers; this normalizes either shape to one row.
function firstSandbox<T>(row: { sandboxes: T | T[] | null }): T | null {
  if (Array.isArray(row.sandboxes)) return row.sandboxes[0] ?? null
  return row.sandboxes ?? null
}

const toUTCDateKey = (d: Date) => d.toISOString().slice(0, 10)

// Was Date#toDateString(), which keys days by the server's local timezone.
// getDayActivity already treats a "day" as a UTC boundary; a host whose local
// zone isn't UTC made the two disagree, and in production (containers default
// to UTC) a user west of UTC could see their streak break hours before their
// own midnight. Keying by the UTC calendar day instead makes this deterministic
// and matches getDayActivity.
export function computeStreakDays(createdAts: string[], now: Date = new Date()): number {
  const sessionDates = new Set(createdAts.map((c) => toUTCDateKey(new Date(c))))
  let streakDays = 0
  const cursor = new Date(now)
  while (sessionDates.has(toUTCDateKey(cursor))) {
    streakDays++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return streakDays
}

// The service-role key bypasses RLS, so every session-scoped write must prove
// the caller owns the session before it touches sandboxes or attempts.
async function assertOwnsSession(sessionId: string, dbUserId: string) {
  const { data, error } = await supabase
    .from('learning_sessions')
    .select('id')
    .eq('id', sessionId)
    .eq('user_id', dbUserId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new AppError(404, 'Session not found')
}

export const createSession = async (dbUserId: string, title: string, userInput: string, sandbox: SandboxPayload) => {
  const { data: session, error: sessionError } = await supabase
    .from('learning_sessions')
    .insert({ user_id: dbUserId, title, user_input: userInput })
    .select()
    .single()

  if (sessionError) throw sessionError

  const { data: sandboxRow, error: sandboxError } = await supabase
    .from('sandboxes')
    .insert({
      session_id: session.id,
      intent: userInput,
      topic: sandbox.concept,
      concept: sandbox.concept,
      difficulty: sandbox.difficulty,
      estimated_minutes: sandbox.estimatedMinutes,
      skills: sandbox.skills,
      language: sandbox.language,
      broken_code: sandbox.brokenCode,
      current_code: sandbox.brokenCode,
      solution_code: sandbox.solutionCode,
      task: sandbox.task,
      hints: sandbox.hints,
      explanation: sandbox.conceptOverview,
      quiz_question: sandbox.quizQuestion,
      quiz_options: sandbox.quizOptions,
      quiz_correct_index: sandbox.quizCorrectIndex,
      is_solved: false,
      extra_data: {
        realWorldAnalogy: sandbox.realWorldAnalogy,
        requestFlow: sandbox.requestFlow,
        syntaxBreakdown: sandbox.syntaxBreakdown
      }
    })
    .select()
    .single()

  if (sandboxError) throw sandboxError

  return { session, sandbox: sandboxRow }
}

export const listSessions = async (dbUserId: string) => {
  const { data, error } = await supabase
    .from('learning_sessions')
    .select('*, sandboxes(concept, language, is_solved)')
    .eq('user_id', dbUserId)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []).map((row) => {
    const sandbox = firstSandbox<{ concept: string; language: string; is_solved: boolean }>(row)
    return { ...row, sandboxes: undefined, concept: sandbox?.concept ?? null, language: sandbox?.language ?? null, is_solved: sandbox?.is_solved ?? false }
  })
}

export const getSessionDetail = async (sessionId: string, dbUserId: string) => {
  const { data, error } = await supabase
    .from('learning_sessions')
    .select('*, sandboxes(*)')
    .eq('id', sessionId)
    .eq('user_id', dbUserId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new AppError(404, 'Session not found')

  const sandbox = firstSandbox<Record<string, any>>(data)
  if (!sandbox) throw new AppError(404, 'Session has no sandbox')

  return { session: data, sandbox }
}

export const updateSessionMeta = async (
  sessionId: string,
  dbUserId: string,
  updates: { title?: string; status?: string; bookmarked?: boolean }
) => {
  const payload: Record<string, unknown> = {}
  if (updates.title !== undefined) payload.title = updates.title
  if (updates.status !== undefined) payload.status = updates.status
  if (updates.bookmarked !== undefined) payload.bookmarked = updates.bookmarked

  const { data, error } = await supabase
    .from('learning_sessions')
    .update(payload)
    .eq('id', sessionId)
    .eq('user_id', dbUserId)
    .select()
    .maybeSingle()

  if (error) throw error
  if (!data) throw new AppError(404, 'Session not found')
  return data
}

export const deleteSession = async (sessionId: string, dbUserId: string) => {
  await assertOwnsSession(sessionId, dbUserId)

  const { data: sandboxRow } = await supabase
    .from('sandboxes')
    .select('id')
    .eq('session_id', sessionId)
    .maybeSingle()

  if (sandboxRow) {
    await supabase.from('attempts').delete().eq('sandbox_id', sandboxRow.id)
    await supabase.from('sandboxes').delete().eq('id', sandboxRow.id)
  }

  const { error } = await supabase
    .from('learning_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', dbUserId)

  if (error) throw error
}

export const updateSandbox = async (
  sessionId: string,
  dbUserId: string,
  updates: {
    quizQuestion?: string
    quizOptions?: string[]
    quizCorrectIndex?: number
    isSolved?: boolean
    currentCode?: string
    progress?: number
  }
) => {
  await assertOwnsSession(sessionId, dbUserId)

  const payload: Record<string, unknown> = {}
  if (updates.quizQuestion !== undefined) payload.quiz_question = updates.quizQuestion
  if (updates.quizOptions !== undefined) payload.quiz_options = updates.quizOptions
  if (updates.quizCorrectIndex !== undefined) payload.quiz_correct_index = updates.quizCorrectIndex
  if (updates.isSolved !== undefined) payload.is_solved = updates.isSolved
  if (updates.currentCode !== undefined) payload.current_code = updates.currentCode
  if (updates.progress !== undefined) payload.progress = updates.progress

  const { data, error } = await supabase
    .from('sandboxes')
    .update(payload)
    .eq('session_id', sessionId)
    .select()
    .maybeSingle()

  if (error) throw error
  if (!data) throw new AppError(404, 'Session has no sandbox')
  return data
}

export const recordAttempt = async (sessionId: string, dbUserId: string, submittedCode: string, isCorrect: boolean) => {
  await assertOwnsSession(sessionId, dbUserId)

  const { data: sandboxRow, error: findError } = await supabase
    .from('sandboxes')
    .select('id')
    .eq('session_id', sessionId)
    .maybeSingle()

  if (findError) throw findError
  if (!sandboxRow) throw new AppError(404, 'Session has no sandbox')

  const { error } = await supabase.from('attempts').insert({
    sandbox_id: sandboxRow.id,
    submitted_code: submittedCode,
    feedback: { isCorrect },
    score: isCorrect ? 100 : 0
  })

  if (error) throw error
}

// ponytail: "top topics" buckets by the concept field rather than a curated category
// taxonomy — good enough until product wants real category mapping.
export const getProfileStats = async (dbUserId: string, authId: string) => {
  const { data: authUser } = await supabase.auth.admin.getUserById(authId)
  const { data: profile } = await supabase.from('users').select('username, avatar_url').eq('id', dbUserId).maybeSingle()

  const { data: sessions, error } = await supabase
    .from('learning_sessions')
    .select('id, title, status, created_at, bookmarked, sandboxes(id, concept, language, progress, is_solved)')
    .eq('user_id', dbUserId)
    .order('created_at', { ascending: false })

  if (error) throw error

  const rows = (sessions ?? []).map((row) => ({
    ...row,
    sandbox: firstSandbox<{ id: string; concept: string; language: string; progress: number; is_solved: boolean }>(row)
  }))

  const totalSessions = rows.length
  const conceptsLearned = new Set(
    rows.filter((r) => r.sandbox?.progress === 100 && r.sandbox?.concept).map((r) => r.sandbox!.concept)
  ).size
  const bookmarkedCount = rows.filter((r) => r.bookmarked).length
  const solvedCount = rows.filter((r) => r.sandbox?.is_solved).length

  const sandboxIds = rows.map((r) => r.sandbox?.id).filter((id): id is string => !!id)
  let attemptsCount = 0
  let quizAccuracy: number | null = null
  if (sandboxIds.length > 0) {
    const { data: attempts, error: attemptsError } = await supabase
      .from('attempts')
      .select('feedback')
      .in('sandbox_id', sandboxIds)
    if (attemptsError) throw attemptsError
    attemptsCount = attempts?.length ?? 0
    if (attemptsCount > 0) {
      const correct = attempts!.filter((a) => (a.feedback as { isCorrect?: boolean } | null)?.isCorrect).length
      quizAccuracy = Math.round((correct / attemptsCount) * 100)
    }
  }

  // progress (25/50/75/100) tracks how far each individual session got;
  // a topic's bar shows the average completion across its sessions.
  const topicProgress = new Map<string, { count: number; totalProgress: number }>()
  for (const r of rows) {
    const concept = r.sandbox?.concept
    if (!concept) continue
    const entry = topicProgress.get(concept) ?? { count: 0, totalProgress: 0 }
    entry.count += 1
    entry.totalProgress += r.sandbox?.progress ?? 25
    topicProgress.set(concept, entry)
  }
  const topTopics = [...topicProgress.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 5)
    .map(([name, { count, totalProgress }]) => ({ name, count, avgProgress: Math.round(totalProgress / count) }))

  const streakDays = computeStreakDays(rows.map((r) => r.created_at))

  return {
    username: profile?.username ?? null,
    email: authUser?.user?.email ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    memberSince: authUser?.user?.created_at ?? null,
    totalSessions,
    conceptsLearned,
    streakDays,
    bookmarkedCount,
    solvedCount,
    attemptsCount,
    quizAccuracy,
    topTopics,
    recentSessions: rows.slice(0, 6).map((r) => ({
      id: r.id,
      title: r.title,
      created_at: r.created_at,
      language: r.sandbox?.language ?? null
    }))
  }
}

// A session can be worked on across multiple days, so "what happened on this day" is the
// union of sessions created that day and attempts submitted that day, not just the former.
export const getDayActivity = async (dbUserId: string, dateStr: string) => {
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`)
  if (Number.isNaN(dayStart.getTime())) throw new AppError(400, 'Invalid date')
  const dayEnd = new Date(dayStart)
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1)

  const { data: sessions, error } = await supabase
    .from('learning_sessions')
    .select('id, title, created_at, sandboxes(id, concept, language, is_solved)')
    .eq('user_id', dbUserId)

  if (error) throw error

  const rows = (sessions ?? []).map((row) => ({
    ...row,
    sandbox: firstSandbox<{ id: string; concept: string; language: string; is_solved: boolean }>(row)
  }))

  const sandboxIdToSessionId = new Map<string, string>(
    rows.filter((r) => !!r.sandbox?.id).map((r) => [r.sandbox!.id, r.id] as [string, string])
  )
  const sandboxIds = [...sandboxIdToSessionId.keys()]

  let dayAttempts: { sessionId: string; createdAt: string; isCorrect: boolean; score: number }[] = []
  if (sandboxIds.length > 0) {
    const { data: attempts, error: attemptsError } = await supabase
      .from('attempts')
      .select('sandbox_id, created_at, feedback, score')
      .in('sandbox_id', sandboxIds)
      .gte('created_at', dayStart.toISOString())
      .lt('created_at', dayEnd.toISOString())
    if (attemptsError) throw attemptsError
    dayAttempts = (attempts ?? [])
      .map((a) => ({
        sessionId: sandboxIdToSessionId.get(a.sandbox_id),
        createdAt: a.created_at,
        isCorrect: !!(a.feedback as { isCorrect?: boolean } | null)?.isCorrect,
        score: a.score as number
      }))
      .filter((a): a is { sessionId: string; createdAt: string; isCorrect: boolean; score: number } => !!a.sessionId)
  }

  const sessionsCreatedThatDay = new Set(
    rows.filter((r) => { const d = new Date(r.created_at); return d >= dayStart && d < dayEnd }).map((r) => r.id)
  )
  const sessionIdsWithAttempts = new Set(dayAttempts.map((a) => a.sessionId))
  const sessionIdsInvolved = new Set([...sessionsCreatedThatDay, ...sessionIdsWithAttempts])

  const sessionsForDay = rows
    .filter((r) => sessionIdsInvolved.has(r.id))
    .map((r) => ({
      id: r.id,
      title: r.title,
      language: r.sandbox?.language ?? null,
      concept: r.sandbox?.concept ?? null,
      isSolved: r.sandbox?.is_solved ?? false,
      createdThisDay: sessionsCreatedThatDay.has(r.id),
      attempts: dayAttempts
        .filter((a) => a.sessionId === r.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((a) => ({ createdAt: a.createdAt, isCorrect: a.isCorrect, score: a.score }))
    }))
    .sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''))

  return { date: dateStr, sessions: sessionsForDay }
}
