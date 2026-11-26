import { useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Bug, Terminal, Sparkles, ArrowRight } from 'lucide-react'
import AppLayout from '../components/layout/AppLayout'
import { useSessionsStore } from '../store/sessionsStore'

const exampleChips = [
  'CORS blocked by policy',
  'How does JWT work',
  'SQL LEFT JOIN',
  'TypeScript generic error',
  'React useEffect loop',
  'Promise.all vs allSettled',
]

// Static for now — there's no "bug of the day" endpoint yet. Swap this for a
// real fetch once the backend has one; the UI below doesn't need to change.
const BUG_OF_THE_DAY = {
  title: 'Promise.all swallows one failing request',
  prompt: 'Promise.all rejects everything when only one of three requests fails',
}

// A textarea that grows with its content instead of reserving a fixed block
// of empty space, so the page starts compact and only takes more room once
// there's something worth showing.
const MIN_EDITOR_PX = 84
const MAX_EDITOR_PX = 220

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

export default function HomePage() {
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const reducedMotion = useReducedMotion()
  const typingRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { sessions, loadSessions } = useSessionsStore()

  useEffect(() => {
    loadSessions()
    // Run once on mount: loadSessions is a stable zustand action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => {
    if (typingRef.current) clearInterval(typingRef.current)
  }, [])

  // Keep the editor's height in sync with its content on every change.
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = `${MIN_EDITOR_PX}px`
    el.style.height = `${Math.min(MAX_EDITOR_PX, Math.max(MIN_EDITOR_PX, el.scrollHeight))}px`
  }, [input])

  const handleGenerate = () => {
    if (!input.trim()) return
    navigate('/playground', { state: { userInput: input } })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleGenerate()
  }

  // Fills the prompt box with a typewriter effect so picking an example or
  // the bug of the day feels like something is being "entered", not pasted.
  const typeInto = (text: string) => {
    if (typingRef.current) clearInterval(typingRef.current)
    if (reducedMotion) {
      setInput(text)
      return
    }
    setInput('')
    let i = 0
    typingRef.current = setInterval(() => {
      i++
      setInput(text.slice(0, i))
      if (i >= text.length && typingRef.current) clearInterval(typingRef.current)
    }, 20)
  }

  const meterWidth = Math.min(100, input.trim().length * 2.2)
  const recent = sessions.filter((s) => !s.is_solved).slice(0, 3)
  const ready = input.trim().length > 0

  return (
    <AppLayout>
      <div className="h-full overflow-y-auto flex flex-col">

        {/* Bug of the day — a full-width highlight bar, like a nav strip,
            above the rest of the page rather than inside the centered column. */}
        <button
          onClick={() => typeInto(BUG_OF_THE_DAY.prompt)}
          className="w-full flex-none flex items-center gap-3 md:gap-4 border-b border-err/25 bg-err/5 px-4 md:px-8 py-3 text-left transition hover:bg-err/10 group"
        >
          <span className="bug-pulse flex h-8 w-8 flex-none items-center justify-center rounded-full bg-err/15 text-err">
            <Bug size={17} />
          </span>
          <span className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2.5">
            <span className="font-mono text-base md:text-lg font-bold uppercase tracking-wide text-err">
              Bug of the day
            </span>
            <span className="truncate text-base md:text-lg font-semibold text-ink">
              {BUG_OF_THE_DAY.title}
            </span>
          </span>
          <span className="hidden sm:flex flex-none items-center gap-1 text-sm font-semibold text-err opacity-60 group-hover:opacity-100 transition">
            Try it <ArrowRight size={15} />
          </span>
        </button>

        <div className="flex-1 px-4 md:px-8 py-5 md:py-7">
          <div className="max-w-3xl mx-auto flex min-h-full flex-col justify-center">

            {/* Heading */}
            <h1
              style={{ ['--i' as string]: 0 }}
              className="rise-in text-ink text-[clamp(24px,3.4vw,36px)] font-extrabold tracking-tight text-center font-display"
            >
              What's broken today?
            </h1>
            <p style={{ ['--i' as string]: 1 }} className="rise-in text-mute text-center mt-2 mb-5 max-w-[52ch] mx-auto text-sm md:text-base">
              Paste an error, describe a bug, or name something you want to understand. FixIt builds a small
              broken project for you to repair.
            </p>

            {/* Terminal-style input */}
            <div
              style={{ ['--i' as string]: 2 }}
              className="rise-in rounded-2xl border border-line bg-ed overflow-hidden shadow-sm transition-colors focus-within:border-accent"
            >
              <div className="flex items-center gap-2 px-4 py-2 border-b border-ed-line">
                <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
                <span className="ml-2 flex items-center gap-1.5 font-mono text-[13px] text-ed-mute">
                  <Terminal size={13} /> describe-the-bug
                </span>
              </div>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="TypeError: Cannot read properties of undefined (reading 'map')"
                rows={3}
                className="w-full resize-none bg-transparent px-5 py-3 font-mono text-[15px] leading-7 text-ed-ink placeholder-ed-mute outline-none"
                style={{ height: MIN_EDITOR_PX, maxHeight: MAX_EDITOR_PX, overflowY: 'auto' }}
              />
              <div className="flex items-center justify-between gap-4 px-5 pb-3 font-mono text-xs text-ed-mute">
                <span className="h-1 flex-1 rounded-full bg-ed-line overflow-hidden">
                  <span
                    className="block h-full rounded-full bg-gradient-to-r from-accent to-ok transition-[width] duration-300"
                    style={{ width: `${meterWidth}%` }}
                  />
                </span>
                <span className="flex-none">⌘ + Enter to run</span>
              </div>
            </div>

            {/* Example chips */}
            <div style={{ ['--i' as string]: 3 }} className="rise-in flex flex-wrap gap-2 mt-3">
              {exampleChips.map((chip) => (
                <button
                  key={chip}
                  onClick={() => typeInto(chip)}
                  className="px-3.5 py-1.5 rounded-full border border-line bg-panel text-ink text-sm transition hover:border-accent"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Generate button */}
            <button
              onClick={handleGenerate}
              disabled={!ready}
              style={{ ['--i' as string]: 4 }}
              className={`rise-in w-full mt-7 flex items-center justify-center gap-2 rounded-xl py-3 font-semibold text-white bg-accent transition hover:brightness-110 disabled:bg-line disabled:text-mute disabled:hover:brightness-100 ${
                ready ? 'cta-ready' : ''
              }`}
            >
              <Sparkles size={18} />
              Build my sandbox
              <ArrowRight size={18} />
            </button>

            {/* Continue where you left off — a single compact row, not a tall grid */}
            {recent.length > 0 && (
              <div style={{ ['--i' as string]: 5 }} className="rise-in mt-5">
                <p className="text-xs font-mono uppercase tracking-wide text-mute mb-2">
                  Continue where you left off
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {recent.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => navigate('/playground', { state: { userInput: s.user_input, sessionId: s.id } })}
                      className="flex flex-none w-56 items-center gap-2.5 rounded-xl border border-line bg-panel px-3.5 py-2.5 text-left transition hover:border-accent"
                    >
                      <span className={`h-2 w-2 flex-none rounded-full ${s.is_solved ? 'bg-ok' : 'bg-err'}`} />
                      <span className="truncate text-sm text-ink">{s.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  )
}
