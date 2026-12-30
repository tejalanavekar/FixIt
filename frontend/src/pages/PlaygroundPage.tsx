import { useState, useEffect, useMemo, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import type { SandboxResponse } from '../types'
import { generateSandbox, retryQuiz } from '../services/sandbox.service'
import { apiErrorMessage } from '../services/api'
import { createSession, updateSession, updateSandbox as persistSandbox, submitAttempt, getSessionDetail, sandboxRowToResponse } from '../services/session.service'
import AppLayout from '../components/layout/AppLayout'
import { useSessionsStore } from '../store/sessionsStore'
import { useUnsavedWorkStore } from '../store/unsavedWorkStore'
import { Home, Pencil, Code2, Lightbulb, Pin, CheckCircle, Bug, Copy, Check, SearchX } from 'lucide-react'
import ConceptCard from './ConceptCard'
import CodeEditor from './CodeEditor'
import HintsPanel from './HintsPanel'
import ConceptDrawer from './ConceptDrawer'
import { reformatIfMinified } from '../lib/formatCode'

export default function PlaygroundPage() {
    const location = useLocation()
    const navigate = useNavigate()
    const userInput = location.state?.userInput as string
    const resumedSessionId = location.state?.sessionId as string | undefined
    const addSession = useSessionsStore((s) => s.addSession)
    const setSessions = useSessionsStore((s) => s.setSessions)
    const setHasUnsavedWork = useUnsavedWorkStore((s) => s.setHasUnsavedWork)
    // The code as last loaded/persisted — compared against the live editor
    // value to tell whether there's anything to lose by navigating away.
    const startingCodeRef = useRef('')
    const [sandbox, setSandbox] = useState<SandboxResponse | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    // A session id that doesn't exist, or belongs to someone else — the backend
    // 404s either way so from here they're indistinguishable, and distinct from
    // a transient load failure: retrying a 404 can never succeed.
    const [notFound, setNotFound] = useState(false)
    const [userCode, setUserCode] = useState('')
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [isSolved, setIsSolved] = useState(false)
    const [showQuiz, setShowQuiz] = useState(false)
    const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
    const [showSolution, setShowSolution] = useState(false)
    const [leftWidth, setLeftWidth] = useState(70)
    const [isDragging, setIsDragging] = useState(false)
    const [sessionId, setSessionId] = useState<string | null>(resumedSessionId ?? null)
    const [isQuizCorrect, setIsQuizCorrect] = useState<boolean | null>(null)
    const [isRetryingQuiz, setIsRetryingQuiz] = useState(false)
    const [mobileTab, setMobileTab] = useState<'code' | 'info'>('code')
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
    const [justCopied, setJustCopied] = useState(false)
    const quizShakeKey = useRef(0)
    const [quizShake, setQuizShake] = useState(0)
    const [isEditingTitle, setIsEditingTitle] = useState(false)
    const [titleValue, setTitleValue] = useState('')
    const titleInputRef = useRef<HTMLInputElement>(null)
    // Tracks which navigation (session id, or a fresh prompt) this component last loaded.
    // The same /playground route instance is reused across sidebar clicks (no remount),
    // so without this every other session would keep showing the first one's content.
    // Comparing against the key also absorbs React StrictMode's double-invoke in dev,
    // which would otherwise call fetchSandbox twice and create two sessions per prompt.
    const loadedKeyRef = useRef<string | null>(null)

    useEffect(() => {
      const handler = () => setIsMobile(window.innerWidth < 768)
      window.addEventListener('resize', handler)
      return () => window.removeEventListener('resize', handler)
    }, [])

    useEffect(() => {
      if (isEditingTitle) titleInputRef.current?.focus()
    }, [isEditingTitle])

    // Keeps the shared "unsaved work" flag (read by Sidebar navigation and
    // the tab-close guard below) in sync with whether there's an edit that
    // hasn't been solved yet.
    useEffect(() => {
      setHasUnsavedWork(userCode !== startingCodeRef.current && isQuizCorrect !== true)
    }, [userCode, isQuizCorrect, setHasUnsavedWork])

    useEffect(() => () => setHasUnsavedWork(false), [setHasUnsavedWork])

    useEffect(() => {
      const handler = (e: BeforeUnloadEvent) => {
        if (!useUnsavedWorkStore.getState().hasUnsavedWork) return
        e.preventDefault()
        e.returnValue = ''
      }
      window.addEventListener('beforeunload', handler)
      return () => window.removeEventListener('beforeunload', handler)
    }, [])

    const resetQuizState = () => {
      setSelectedAnswer(null)
      setIsQuizCorrect(null)
      setShowSolution(false)
      setIsSolved(false)
      setShowQuiz(false)
    }

    const resumeSession = async (id: string) => {
    try {
      setIsLoading(true)
      setError(null)
      setNotFound(false)
      resetQuizState()
      const { session, sandbox: sandboxRow } = await getSessionDetail(id)
      const data = sandboxRowToResponse(sandboxRow, session.title)
      // The AI occasionally returns code as one long line instead of
      // properly multi-line. Reformat only for display — what's stored
      // stays untouched.
      setSandbox({
        ...data,
        brokenCode: reformatIfMinified(data.brokenCode),
        solutionCode: reformatIfMinified(data.solutionCode),
      })
      setSessionId(session.id)
      const startingCode = reformatIfMinified(sandboxRow.current_code || sandboxRow.broken_code)
      setUserCode(startingCode)
      startingCodeRef.current = startingCode
      if (sandboxRow.progress >= 50) {
        setIsSolved(true)
        setShowQuiz(true)
      }
      if (sandboxRow.is_solved) {
        setSelectedAnswer(sandboxRow.quiz_correct_index)
        setIsQuizCorrect(true)
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setNotFound(true)
      } else {
        setError('Failed to load session. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoHome = async () => {
    if (sessionId) {
      try {
        await persistSandbox(sessionId, { currentCode: userCode })
      } catch {
        // best-effort save — don't block navigation on it
      }
    }
    navigate('/home')
  }

  const handleStartEditTitle = () => {
    if (!sandbox) return
    setTitleValue(sandbox.title)
    setIsEditingTitle(true)
  }

  const handleCommitTitle = async () => {
    setIsEditingTitle(false)
    const newTitle = titleValue.trim()
    if (!sandbox || !newTitle || newTitle === sandbox.title) return
    setSandbox({ ...sandbox, title: newTitle })
    if (sessionId) {
      setSessions((prev) => prev.map((row) => (row.id === sessionId ? { ...row, title: newTitle } : row)))
      try {
        await updateSession(sessionId, { title: newTitle })
      } catch {
        // best-effort — leave the title as-is if the rename fails
      }
    }
  }

    useEffect(() => {
  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return

    const newWidth =
      (e.clientX / window.innerWidth) * 100

    if (newWidth > 40 && newWidth < 85) {
      setLeftWidth(newWidth)
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
  }
}, [isDragging])

useEffect(() => {
  if (isDragging) {
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
  } else {
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }

  return () => {
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }
}, [isDragging])

    const fetchSandbox = async () => {
    try {
      setIsLoading(true)
      setError(null)
      resetQuizState()
      setSessionId(null)
      const data = await generateSandbox(userInput)
      // Same safety net as resumeSession — reformat for display only; the
      // session is created from the original, unformatted `data`.
      setSandbox({
        ...data,
        brokenCode: reformatIfMinified(data.brokenCode),
        solutionCode: reformatIfMinified(data.solutionCode),
      })
      const startingCode = reformatIfMinified(data.brokenCode)
      setUserCode(startingCode)
      startingCodeRef.current = startingCode
      const { session } = await createSession(data.title, userInput, data)
      setSessionId(session.id)
      addSession(session)
    } catch (err) {
      // Show the server's reason (rate limit, model unavailable) when it sent one.
      setError(apiErrorMessage(err, 'Failed to generate sandbox. Please try again.'))
    } finally {
      setIsLoading(false)
    }
  }

  // Declared after fetchSandbox/resumeSession so neither is read before its
  // definition. Deps stay narrow on purpose: loadedKeyRef makes this fire once
  // per navigation, and adding the handlers would re-run it on every render.
  // Both loaders flip isLoading as their first statement; that is the point of
  // this effect, so set-state-in-effect is disabled for the two calls below.
  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
  useEffect(() => {
    if (!userInput && !resumedSessionId) {
      navigate('/home')
      return
    }
    const key = resumedSessionId ?? `new:${userInput}`
    if (loadedKeyRef.current === key) return
    loadedKeyRef.current = key

    if (resumedSessionId) {
      resumeSession(resumedSessionId)
      return
    }
    fetchSandbox()
  }, [resumedSessionId, userInput])
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  // The first line where the broken code and the solution differ — used to
  // put a bug marker in the Monaco gutter. Derived from real sandbox data,
  // not guessed, and only recomputed when a new sandbox loads.
  const bugLine = useMemo(() => {
    if (!sandbox) return null
    const brokenLines = sandbox.brokenCode.split('\n')
    const fixedLines = sandbox.solutionCode.split('\n')
    const max = Math.max(brokenLines.length, fixedLines.length)
    for (let i = 0; i < max; i++) {
      if (brokenLines[i] !== fixedLines[i]) return i + 1
    }
    return null
  }, [sandbox])

  const handleSubmit = () => {
    setIsSolved(true)
    setShowQuiz(true)
    if (sessionId) persistSandbox(sessionId, { progress: 50 }).catch(() => {})
  }

  const handleAnswerSelect = async (index: number) => {
    if (!sandbox || selectedAnswer !== null) return
    setSelectedAnswer(index)
    const correct = index === sandbox.quizCorrectIndex
    setIsQuizCorrect(correct)
    if (!correct) {
      quizShakeKey.current += 1
      setQuizShake(quizShakeKey.current)
    }

    if (sessionId) {
      submitAttempt(sessionId, userCode, correct).catch(() => {})
      if (correct) {
        updateSession(sessionId, { status: 'completed' }).catch(() => {})
        persistSandbox(sessionId, { isSolved: true, progress: 100 }).catch(() => {})
        // The sidebar/profile activity board reads the cached sessions list, which
        // otherwise never learns this session got solved until a full reload.
        setSessions((prev) => prev.map((row) => (row.id === sessionId ? { ...row, is_solved: true } : row)))
      } else {
        persistSandbox(sessionId, { progress: 75 }).catch(() => {})
      }
    }
  }

  const handleRetryQuiz = async () => {
    if (!sandbox) return
    try {
      setIsRetryingQuiz(true)
      const newQuiz = await retryQuiz(sandbox.concept, sandbox.quizQuestion)
      const updatedSandbox = { ...sandbox, ...newQuiz }
      setSandbox(updatedSandbox)
      setSelectedAnswer(null)
      setIsQuizCorrect(null)
      if (sessionId) persistSandbox(sessionId, newQuiz).catch(() => {})
    } catch {
      setError('Failed to generate a new question. Please try again.')
    } finally {
      setIsRetryingQuiz(false)
    }
  }

  const handleCopyCode = () => {
    navigator.clipboard.writeText(userCode)
    setJustCopied(true)
    setTimeout(() => setJustCopied(false), 1500)
  }

  if (isLoading) {
    return (
        <AppLayout>
        <div className="flex flex-col items-center justify-center h-full gap-4">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-mute text-sm">Building your sandbox…</p>
        </div>
      </AppLayout>
    )
  }
  if (notFound) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-4">
          <SearchX size={32} className="text-mute" />
          <p className="text-ink font-semibold">Session not found</p>
          <p className="text-mute text-sm max-w-xs">
            This sandbox doesn't exist, or isn't yours to open.
          </p>
          <button
            onClick={() => navigate('/home')}
            className="bg-accent text-white px-4 py-2 rounded-lg text-sm"
          >
            Back to Home
          </button>
        </div>
      </AppLayout>
    )
  }
  if (error) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-full gap-4">
          <p className="text-err">{error}</p>
          <button
            onClick={() => (resumedSessionId ? resumeSession(resumedSessionId) : fetchSandbox())}
            className="bg-accent text-white px-4 py-2 rounded-lg text-sm"
          >
            Try Again
          </button>
        </div>
      </AppLayout>
    )
  }
  if (!sandbox) return null
  return (
    <AppLayout>
      <div className="flex flex-col h-full">

        {/* Top Bar */}
        <div className="flex items-center justify-between px-3 md:px-6 py-3 border-b border-line">
          {isEditingTitle ? (
            <input
              ref={titleInputRef}
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={handleCommitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitTitle()
                if (e.key === 'Escape') setIsEditingTitle(false)
              }}
              className="text-sm font-mono text-ink bg-panel border border-accent rounded px-1.5 py-0.5 min-w-0 flex-1 mr-4 outline-none"
            />
          ) : (
            <span className="text-sm font-mono text-ink truncate">{sandbox.title}</span>
          )}
          <div className="flex items-center gap-4 flex-shrink-0">
            <button
              onClick={handleGoHome}
              className="flex items-center gap-1 text-sm font-bold text-mute hover:text-ink transition"
            >
              <Home size={14} /> Home
            </button>
            <button
              onClick={handleStartEditTitle}
              className="flex items-center gap-1 text-sm font-bold text-mute hover:text-ink transition"
            >
              <Pencil size={14} /> Edit
            </button>
          </div>
        </div>

        {/* Concept Card — always visible */}
        <ConceptCard sandbox={sandbox} onLearnMore={() => setIsDrawerOpen(true)} />

        {/* Mobile tab bar — Code / Hints switcher */}
        <div className="md:hidden flex border-b border-line flex-shrink-0">
          {(['code', 'info'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={`flex-1 py-2.5 text-sm font-medium transition border-b-2 flex items-center justify-center gap-1.5 ${
                mobileTab === tab ? 'border-accent text-accent' : 'border-transparent text-mute'
              }`}
            >
              {tab === 'code' ? <Code2 size={14} /> : <Lightbulb size={14} />} {tab === 'code' ? 'Code' : 'Hints'}
            </button>
          ))}
        </div>

        {/* Main Content */}
        <div className="flex flex-1 overflow-hidden">

          {/* Left — Code Editor (scrollable on mobile, fixed split on desktop) */}
          <div
            className={`flex-col overflow-y-auto md:overflow-hidden ${mobileTab === 'code' ? 'flex' : 'hidden'} md:flex`}
            style={{ width: isMobile ? '100%' : `${leftWidth}%` }}
          >

            {/* Editor Header */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-line bg-panel">
              <span className="flex items-center gap-2 text-sm font-mono uppercase text-mute">
                {sandbox.language}
                <span className={`flex items-center gap-1 normal-case text-xs font-sans font-semibold ${isQuizCorrect ? 'text-ok' : 'text-err'}`}>
                  {isQuizCorrect ? <CheckCircle size={13} /> : <Bug size={13} className={isSolved ? '' : 'bug-pulse'} />}
                  {isQuizCorrect ? 'Bug caught' : 'Bug alive'}
                </span>
              </span>
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1 text-xs text-mute hover:text-ink transition"
              >
                {justCopied ? <Check size={13} /> : <Copy size={13} />} {justCopied ? 'Copied' : 'Copy'}
              </button>
            </div>

            {/* Monaco Editor — fixed height on mobile so quiz/task scroll below it */}
            <div className="h-56 md:h-auto md:flex-1 overflow-hidden flex-shrink-0">
              <CodeEditor
                value={userCode}
                language={sandbox.language}
                onChange={(val) => setUserCode(val || '')}
                markerLine={bugLine}
                markerFixed={isQuizCorrect === true}
                celebrate={isQuizCorrect === true}
              />
            </div>

            {/* Task Card */}
            {!showQuiz && (
              <div className="m-4 p-4 border border-accent/30 bg-accent/5 rounded-xl">
                <p className="text-accent text-sm font-semibold mb-1 flex items-center gap-1">
                  <Pin size={14} /> Your task
                </p>
                <p className="text-sm text-ink">{sandbox.task}</p>
              </div>
            )}

            {/* Quiz Section */}
            {showQuiz && (
              <div
                key={quizShake}
                className={`m-4 p-4 border border-accent/30 bg-accent/5 rounded-xl ${quizShake ? 'shake-once' : ''}`}
              >
                <p className="text-accent text-xs font-semibold mb-3 flex items-center gap-1">
                  <CheckCircle size={13} /> Nice fix! Quick check:
                </p>
                <p className="text-sm mb-3 text-ink">
                  {sandbox.quizQuestion}
                </p>
                <div className="space-y-2">
                  {sandbox.quizOptions.map((option, index) => (
                    <button
                      key={index}
                      onClick={() => handleAnswerSelect(index)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition border
                        ${selectedAnswer === null
                          ? 'border-line text-ink hover:border-accent bg-panel'
                          : selectedAnswer === index
                            ? index === sandbox.quizCorrectIndex
                              ? 'border-ok bg-ok/10 text-ok'
                              : 'border-err bg-err/10 text-err'
                            : index === sandbox.quizCorrectIndex && selectedAnswer !== null
                              ? 'border-ok bg-ok/10 text-ok'
                              : 'border-line text-mute'
                        }`}
                    >
                      {String.fromCharCode(65 + index)}. {option}
                    </button>
                  ))}
                </div>

                {selectedAnswer !== null && isQuizCorrect === false && (
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-err text-xs">Not quite — want another shot?</span>
                    <button
                      onClick={handleRetryQuiz}
                      disabled={isRetryingQuiz}
                      className="text-xs font-semibold text-accent hover:brightness-110 disabled:opacity-50 transition"
                    >
                      {isRetryingQuiz ? 'Loading new question…' : 'Try a different question →'}
                    </button>
                  </div>
                )}

                {selectedAnswer !== null && isQuizCorrect === true && (
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-ok text-xs flex items-center gap-1">Nailed it! <CheckCircle size={13} /></span>
                    <button
                      onClick={handleGoHome}
                      className="text-xs font-semibold text-accent hover:brightness-110 transition flex items-center gap-1"
                    >
                      <Home size={14} /> Home
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Bottom Actions — sticky on mobile so Submit is always reachable */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-line bg-panel sticky bottom-0 md:static">
              <button
                onClick={handleSubmit}
                disabled={isSolved}
                className="bg-accent hover:brightness-110 disabled:opacity-50 text-white px-6 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-1.5"
              >
                {isSolved ? <><CheckCircle size={14} /> Submitted</> : 'Submit Fix'}
              </button>
              {!showSolution && (
                <button
                  onClick={() => setShowSolution(true)}
                  className="text-sm text-mute hover:text-ink transition"
                >
                  I give up, show solution
                </button>
              )}
              {showSolution && (
                <span className="text-accent text-xs">
                  Solution revealed in Hints tab
                </span>
              )}
            </div>

          </div>

          {/* Drag divider — desktop only */}
          <div
            onMouseDown={() => setIsDragging(true)}
            className="hidden md:block w-2 relative cursor-col-resize hover:bg-accent/10 transition flex-shrink-0"
          >
            <div className="absolute left-1/2 top-0 -translate-x-1/2 h-full w-[1px] bg-line" />
          </div>

          {/* Right — Hints Panel (full screen on mobile when info tab active) */}
          <div
            className={`overflow-hidden ${mobileTab === 'info' ? 'flex flex-col' : 'hidden'} md:block`}
            style={{ width: isMobile ? '100%' : `${100 - leftWidth}%` }}
          >
  <HintsPanel
    hints={sandbox.hints}
    explanation={sandbox.conceptOverview}
    solutionCode={sandbox.solutionCode}
    showSolution={showSolution}
    language={sandbox.language}
    onUseSolution={() => setUserCode(sandbox.solutionCode)}
  />
</div>

        </div>

        {/* Concept Drawer */}
        <ConceptDrawer
          sandbox={sandbox}
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
        />

      </div>
    </AppLayout>
  )
}
