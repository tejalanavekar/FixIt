import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout'
import { getProfileStats, updateProfile, getDayActivity, type ProfileStats, type DayActivity } from '../services/session.service'
import { apiErrorMessage } from '../services/api'
import { useSessionsStore } from '../store/sessionsStore'
import { ArrowLeft, Clock, BookOpen, Brain, Flame, Pencil, Bug, X, CheckCircle2, XCircle, ArrowUpRight } from 'lucide-react'

function toDateKey(d: Date) {
  // Local calendar day, not UTC — matches the grid's own day bucketing.
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDate(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const isToday = d.toDateString() === today.toDateString()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  if (isToday) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKS = 12

// Builds a 12-week x 7-day grid ending today, counting solved sessions per
// day. This only needs each session's created_at + is_solved, both of which
// the existing session list already returns — no backend change needed.
function buildActivityGrid(solvedDates: Date[]) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const totalDays = WEEKS * 7
  const start = new Date(today.getTime() - (totalDays - 1) * DAY_MS)

  const countByDay = new Map<string, number>()
  for (const d of solvedDates) {
    const key = d.toDateString()
    countByDay.set(key, (countByDay.get(key) ?? 0) + 1)
  }

  const days: { date: Date; count: number; isToday: boolean }[] = []
  for (let i = 0; i < totalDays; i++) {
    const date = new Date(start.getTime() + i * DAY_MS)
    days.push({ date, count: countByDay.get(date.toDateString()) ?? 0, isToday: date.toDateString() === today.toDateString() })
  }

  // Columns are weeks, rows are days-of-week, matching a GitHub-style grid.
  const weeks: { date: Date; count: number; isToday: boolean }[][] = []
  for (let w = 0; w < WEEKS; w++) {
    weeks.push(days.slice(w * 7, w * 7 + 7))
  }
  return weeks
}

function intensityClass(count: number) {
  if (count === 0) return 'bg-line'
  if (count === 1) return 'bg-accent/35'
  if (count === 2) return 'bg-accent/65'
  return 'bg-accent'
}

export default function ProfilePage() {
  const navigate = useNavigate()
  const { sessions, loadSessions } = useSessionsStore()
  const [stats, setStats] = useState<ProfileStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isEditingUsername, setIsEditingUsername] = useState(false)
  const [usernameValue, setUsernameValue] = useState('')
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [isSavingUsername, setIsSavingUsername] = useState(false)
  const usernameInputRef = useRef<HTMLInputElement>(null)
  const [selectedDay, setSelectedDay] = useState<{ key: string; label: string } | null>(null)
  const [dayActivity, setDayActivity] = useState<DayActivity | null>(null)
  const [isDayLoading, setIsDayLoading] = useState(false)
  const [dayError, setDayError] = useState<string | null>(null)

  useEffect(() => {
    getProfileStats()
      .then(setStats)
      .finally(() => setIsLoading(false))
    loadSessions()
    // Run once on mount: loadSessions is a stable zustand action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (isEditingUsername) usernameInputRef.current?.focus()
  }, [isEditingUsername])

  // Real, derived from the same session list the sidebar and home screen use
  // (each row already carries is_solved) — not a separate backend endpoint.
  const totalSessions = sessions.length
  const solvedCount = useMemo(() => sessions.filter((s) => s.is_solved).length, [sessions])
  const solvedRatio = totalSessions > 0 ? solvedCount / totalSessions : 0
  const activityWeeks = useMemo(
    () => buildActivityGrid(sessions.filter((s) => s.is_solved).map((s) => new Date(s.created_at))),
    [sessions]
  )
  const monthLabels = useMemo(() => {
    // One label per calendar month the grid spans, placed under its first week.
    const seen = new Set<string>()
    const labels: { weekIndex: number; label: string }[] = []
    activityWeeks.forEach((week, i) => {
      const key = `${week[0].date.getFullYear()}-${week[0].date.getMonth()}`
      if (!seen.has(key)) {
        seen.add(key)
        labels.push({ weekIndex: i, label: week[0].date.toLocaleDateString(undefined, { month: 'short' }) })
      }
    })
    return labels
  }, [activityWeeks])

  const handleSelectDay = (day: { date: Date; count: number }) => {
    if (day.count === 0) return
    const key = toDateKey(day.date)
    const label = day.date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
    if (selectedDay?.key === key) {
      setSelectedDay(null)
      setDayActivity(null)
      return
    }
    setSelectedDay({ key, label })
    setDayActivity(null)
    setDayError(null)
    setIsDayLoading(true)
    getDayActivity(key)
      .then(setDayActivity)
      .catch((err) => setDayError(apiErrorMessage(err, 'Failed to load that day.')))
      .finally(() => setIsDayLoading(false))
  }

  const handleStartEditUsername = () => {
    if (!stats) return
    setUsernameValue(stats.username ?? '')
    setUsernameError(null)
    setIsEditingUsername(true)
  }

  const handleCommitUsername = async () => {
    const newUsername = usernameValue.trim()
    if (!stats || !newUsername || newUsername === stats.username) {
      setIsEditingUsername(false)
      return
    }
    setIsSavingUsername(true)
    setUsernameError(null)
    try {
      await updateProfile({ username: newUsername })
      setStats({ ...stats, username: newUsername })
      setIsEditingUsername(false)
    } catch (err) {
      setUsernameError(apiErrorMessage(err, 'Failed to save username.'))
    } finally {
      setIsSavingUsername(false)
    }
  }

  if (isLoading || !stats) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      </AppLayout>
    )
  }

  const initial = (stats.username || stats.email || '?').charAt(0).toUpperCase()
  const ringCircumference = 2 * Math.PI * 26
  const ringOffset = ringCircumference * (1 - solvedRatio)

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-5 md:px-10 py-8 md:py-12 text-ink">

        <button
          onClick={() => navigate('/home')}
          className="flex items-center gap-1 text-sm font-medium mb-8 text-mute hover:text-ink transition"
        >
          <ArrowLeft size={14} /> Back
        </button>

        {/* Header */}
        <div className="flex items-center gap-6 mb-10">
          <div className="relative w-28 h-28 flex-shrink-0">
            <svg viewBox="0 0 60 60" className="absolute inset-0 w-full h-full -rotate-90">
              <circle cx="30" cy="30" r="26" fill="none" strokeWidth="4" className="stroke-line" />
              <circle
                cx="30" cy="30" r="26" fill="none" strokeWidth="4" strokeLinecap="round"
                className="stroke-accent transition-[stroke-dashoffset] duration-500"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-[10px] rounded-full bg-accent flex items-center justify-center text-4xl font-semibold text-white overflow-hidden">
              {stats.avatarUrl ? (
                <img src={stats.avatarUrl} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none' }} />
              ) : (
                initial
              )}
            </div>
          </div>
          <div className="min-w-0">
            {isEditingUsername ? (
              <div className="flex items-center gap-2">
                <input
                  ref={usernameInputRef}
                  value={usernameValue}
                  onChange={(e) => setUsernameValue(e.target.value)}
                  onBlur={handleCommitUsername}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCommitUsername()
                    if (e.key === 'Escape') setIsEditingUsername(false)
                  }}
                  disabled={isSavingUsername}
                  className="text-3xl font-bold bg-panel2 border border-accent rounded-lg px-3 py-1 outline-none text-ink font-display"
                />
              </div>
            ) : (
              <button
                onClick={handleStartEditUsername}
                className="group flex items-center gap-2 text-3xl font-bold font-display text-ink"
              >
                {stats.username || stats.email}
                <Pencil size={18} className="text-mute opacity-0 group-hover:opacity-100 transition" />
              </button>
            )}
            {usernameError && <p className="text-xs text-err mt-1">{usernameError}</p>}
            <p className="text-base text-mute mt-1">{stats.email}</p>
            {stats.memberSince && (
              <p className="text-sm mt-1.5 text-mute flex items-center gap-1.5">
                <Clock size={14} /> Member since {new Date(stats.memberSince).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </p>
            )}
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
          <div className="rounded-2xl p-6 border border-line bg-panel">
            <div className="flex items-center gap-3 text-4xl font-bold text-ink"><Bug size={32} className="text-err" /> {solvedCount}</div>
            <p className="text-sm mt-2 text-mute">Sessions solved</p>
          </div>
          <div className="rounded-2xl p-6 border border-line bg-panel">
            <div className="flex items-center gap-3 text-4xl font-bold text-ink"><Brain size={32} className="text-accent" /> {stats.conceptsLearned}</div>
            <p className="text-sm mt-2 text-mute">Concepts learned</p>
          </div>
          <div className="rounded-2xl p-6 border border-line bg-panel">
            <div className="flex items-center gap-3 text-4xl font-bold text-ink"><Flame size={32} className="text-err" /> {stats.streakDays} {stats.streakDays === 1 ? 'day' : 'days'}</div>
            <p className="text-sm mt-2 text-mute">Day streak</p>
          </div>
        </div>

        {/* Activity board — square cells, sized off the viewport rather than
            a fixed pixel value, so the board (months included) fits above
            the fold on short screens and grows on taller ones. */}
        <div className="rounded-2xl p-6 md:p-8 border border-line bg-panel mb-6">
          <h2 className="text-xl font-bold text-ink font-display">Your board, last {WEEKS} weeks</h2>
          <p className="text-sm text-mute mb-4 mt-1">Each light is a day you fixed something. Brighter means more fixes.</p>
          {/* Cell size is capped by viewport height (not a fixed px value), so the
              board — months included — stays above the fold on short screens
              while still growing as large as it can on taller ones. */}
          <div className="flex gap-1.5">
            {activityWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1.5">
                {week.map((day, di) => {
                  const key = toDateKey(day.date)
                  const isSelected = selectedDay?.key === key
                  const label = `${day.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} — ${day.count} solved`
                  return (
                    <div
                      key={di}
                      role={day.count > 0 ? 'button' : undefined}
                      tabIndex={day.count > 0 ? 0 : undefined}
                      aria-label={day.count > 0 ? `${label}. Click to see what you worked on.` : label}
                      title={label}
                      onClick={() => handleSelectDay(day)}
                      onKeyDown={(e) => {
                        if (day.count > 0 && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault()
                          handleSelectDay(day)
                        }
                      }}
                      className={`w-[min(4.2vh,4.2vw)] h-[min(4.2vh,4.2vw)] rounded-[4px] ${intensityClass(day.count)} ${day.isToday ? 'ring-2 ring-err' : ''} ${day.count > 0 ? 'cursor-pointer motion-safe:hover:brightness-110 motion-safe:transition' : ''} ${isSelected ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div className="relative mt-2 text-xs text-mute" style={{ width: `calc(${WEEKS} * (min(4.2vh, 4.2vw) + 6px) - 6px)` }}>
            {monthLabels.map(({ weekIndex, label }) => (
              <span key={weekIndex} className="absolute" style={{ left: `calc(${weekIndex} * (min(4.2vh, 4.2vw) + 6px))` }}>
                {label}
              </span>
            ))}
          </div>

          {selectedDay && (
            <div className="mt-6 pt-5 border-t border-line">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold text-ink">{selectedDay.label}</h3>
                <button
                  onClick={() => { setSelectedDay(null); setDayActivity(null) }}
                  aria-label="Close"
                  className="text-mute hover:text-ink transition p-1 rounded-lg hover:bg-panel2"
                >
                  <X size={16} />
                </button>
              </div>

              {isDayLoading && (
                <div className="flex items-center gap-2 text-sm text-mute py-2">
                  <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" /> Loading...
                </div>
              )}

              {dayError && <p className="text-sm text-err py-2">{dayError}</p>}

              {dayActivity && dayActivity.sessions.length === 0 && (
                <p className="text-sm text-mute py-2">Nothing recorded for this day.</p>
              )}

              {dayActivity && dayActivity.sessions.length > 0 && (
                <div className="space-y-3">
                  {dayActivity.sessions.map((s) => (
                    <div key={s.id} className="rounded-xl border border-line bg-panel2 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {s.isSolved && <Bug size={14} className="text-err flex-shrink-0" />}
                            <span className="text-sm font-medium text-ink truncate">{s.title}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            {s.language && (
                              <span className="text-[11px] px-1.5 py-0.5 rounded uppercase bg-panel text-mute font-mono border border-line">
                                {s.language}
                              </span>
                            )}
                            {s.concept && <span className="text-xs text-mute">{s.concept}</span>}
                            {s.createdThisDay && <span className="text-xs text-mute">· started this day</span>}
                          </div>
                        </div>
                        <button
                          onClick={() => navigate('/playground', { state: { sessionId: s.id } })}
                          className="flex-shrink-0 flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                        >
                          Open <ArrowUpRight size={12} />
                        </button>
                      </div>

                      {s.attempts.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-line space-y-1.5">
                          {s.attempts.map((a, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-mute">
                              {a.isCorrect ? (
                                <CheckCircle2 size={14} className="text-ok flex-shrink-0" />
                              ) : (
                                <XCircle size={14} className="text-err flex-shrink-0" />
                              )}
                              Quiz attempt at {new Date(a.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                              {' — '}{a.isCorrect ? 'correct' : 'incorrect'} ({a.score})
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top Topics */}
        <div className="rounded-2xl p-6 md:p-8 border border-line bg-panel mb-6">
          <h2 className="text-xl font-bold mb-1 text-ink font-display flex items-center gap-2"><BookOpen size={20} className="text-accent" /> Your Top Topics</h2>
          <p className="text-sm text-mute mb-5">Sessions per topic</p>
          {stats.topTopics.length === 0 && (
            <p className="text-sm text-mute">No sessions yet.</p>
          )}
          <div className="space-y-5">
            {stats.topTopics.map((topic) => (
              <div key={topic.name}>
                <div className="flex justify-between text-base mb-2">
                  <span className="text-ink font-medium">{topic.name}</span>
                  <span className="text-mute">{topic.count} sessions</span>
                </div>
                <div className="h-2.5 rounded-full bg-line">
                  <div
                    className="h-2.5 rounded-full bg-accent"
                    style={{ width: `${topic.avgProgress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="rounded-2xl p-6 md:p-8 border border-line bg-panel">
          <h2 className="text-xl font-bold mb-5 text-ink font-display">Recent Sessions</h2>
          {stats.recentSessions.length === 0 && (
            <p className="text-sm text-mute">No sessions yet.</p>
          )}
          <div className="space-y-1">
            {stats.recentSessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-3 border-b border-line last:border-0">
                <div className="flex items-center gap-3 min-w-0">
                  {s.language && (
                    <span className="text-xs px-2 py-1 rounded-lg uppercase bg-panel2 text-mute font-mono border border-line">
                      {s.language}
                    </span>
                  )}
                  <span className="text-base truncate text-ink">{s.title}</span>
                </div>
                <span className="text-sm flex-shrink-0 text-mute">
                  {formatDate(s.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </AppLayout>
  )
}
