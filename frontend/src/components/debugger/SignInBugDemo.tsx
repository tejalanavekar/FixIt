import { useEffect, useRef, useState } from 'react'

/**
 * A tiny storytelling animation for the Sign in hero: a bug crawls onto a
 * broken line of code, the fix gets typed in, the bug is squashed, and the
 * terminal turns green. Loops on its own. Respects prefers-reduced-motion by
 * skipping straight to the "fixed" end state.
 */
export default function SignInBugDemo() {
  const [fixed, setFixed] = useState(false)
  const [bugStage, setBugStage] = useState<'idle' | 'enter' | 'squash' | 'hidden'>('enter')
  const badLineRef = useRef<HTMLDivElement>(null)
  const bugRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (reducedMotion.current) {
      setFixed(true)
      setBugStage('hidden')
      return
    }

    const timers: ReturnType<typeof setTimeout>[] = []
    const run = () => {
      setFixed(false)
      setBugStage('enter')
      timers.push(setTimeout(() => setBugStage('idle'), 2700))
      timers.push(setTimeout(() => setFixed(true), 3800))
      timers.push(setTimeout(() => setBugStage('squash'), 4300))
      timers.push(setTimeout(run, 8500))
    }
    run()
    return () => timers.forEach(clearTimeout)
  }, [])

  // A small splat of particles the instant the bug is squashed.
  useEffect(() => {
    if (bugStage !== 'squash' || reducedMotion.current) return
    const bug = bugRef.current
    const box = containerRef.current
    if (!bug || !box) return
    const match = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(bug.style.transform)
    const bx = match ? Number(match[1]) : 0
    const by = match ? Number(match[2]) : 0
    const particles: HTMLSpanElement[] = []
    for (let i = 0; i < 12; i++) {
      const p = document.createElement('span')
      p.className = 'splat'
      p.style.left = `${bx + 12}px`
      p.style.top = `${by + 12}px`
      const angle = Math.random() * Math.PI * 2
      const dist = 20 + Math.random() * 40
      p.style.setProperty('--x', `${Math.cos(angle) * dist}px`)
      p.style.setProperty('--y', `${Math.sin(angle) * dist}px`)
      box.appendChild(p)
      particles.push(p)
    }
    const cleanup = setTimeout(() => particles.forEach((p) => p.remove()), 700)
    return () => clearTimeout(cleanup)
  }, [bugStage])

  // Position the bug over the broken line (or off to the left while entering).
  useEffect(() => {
    const bug = bugRef.current
    const line = badLineRef.current
    const box = containerRef.current
    if (!bug || !line || !box) return
    const squiggle = line.querySelector('.sq')
    if (!squiggle) return
    const boxRect = box.getBoundingClientRect()
    const lineRect = squiggle.getBoundingClientRect()
    const y = lineRect.top - boxRect.top + lineRect.height / 2 - 15
    const x =
      bugStage === 'enter' ? -34 : lineRect.left - boxRect.left + Math.min(lineRect.width, 120) / 2 - 15
    bug.style.transform = `translate(${x}px, ${y}px)`
  }, [bugStage])

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-2xl border border-ed-line bg-ed text-ed-ink shadow-xl ${
        fixed ? 'ed-fixed' : ''
      }`}
      aria-label="Animated example: a bug is fixed in a code editor"
      role="img"
    >
      <div className="flex items-center gap-2 border-b border-ed-line px-4 py-2.5 font-mono text-[13px] text-ed-mute">
        <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
        <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
        <span className="h-2.5 w-2.5 rounded-full bg-ed-line" />
        <span className="ml-2">profile.js</span>
      </div>

      <div className="relative py-3.5 font-mono text-sm leading-[1.9]">
        <Line n={1}>
          <span className="text-[#c792ea]">async function</span> <span className="text-[#82aaff]">loadProfile</span>
          (id) {'{'}
        </Line>
        <Line n={2}>
          {'  '}
          <span className="text-[#c792ea]">const</span> user = <span className="text-[#c792ea]">await</span>{' '}
          <span className="text-[#82aaff]">getUser</span>(id);
        </Line>
        <Line n={3}>
          {'  '}
          <span className="italic text-ed-mute">// user is undefined for new accounts</span>
        </Line>
        <Line n={4} badRef={badLineRef} bad fixed={fixed}>
          {'  '}
          <span className="text-[#c792ea]">return</span>{' '}
          <span className="sq relative">
            user
            <span
              className={`inline-block overflow-hidden align-bottom text-[#1e8a52] transition-[max-width] duration-300 ${
                fixed ? 'max-w-[3ch]' : 'max-w-0'
              }`}
            >
              ?
            </span>
            .name
          </span>
          ;
        </Line>
        <Line n={5}>{'}'}</Line>

        {bugStage !== 'hidden' && (
          <div
            ref={bugRef}
            className={`bug pointer-events-none absolute left-0 top-0 h-[30px] w-[30px] transition-transform duration-[2200ms] ease-[cubic-bezier(.45,0,.3,1)] ${
              bugStage === 'idle' ? 'idle' : ''
            } ${bugStage === 'squash' ? 'squash' : ''}`}
          >
            <BugSvg />
          </div>
        )}
      </div>

      <div className="min-h-[56px] border-t border-ed-line px-4 py-3 font-mono text-[13px] leading-[1.7]">
        {fixed ? (
          <>
            <div className="text-ok">✓ loadProfile handles new accounts</div>
            <div className="text-ok">✓ 1 passing · bug caught</div>
          </>
        ) : (
          <>
            <div className="text-err">✗ TypeError: Cannot read properties of undefined (reading 'name')</div>
            <div className="text-ed-mute"> at loadProfile (profile.js:4)</div>
          </>
        )}
      </div>
    </div>
  )
}

function Line({
  n,
  bad,
  fixed,
  badRef,
  children,
}: {
  n: number
  bad?: boolean
  fixed?: boolean
  badRef?: React.RefObject<HTMLDivElement | null>
  children: React.ReactNode
}) {
  return (
    <div ref={badRef} className="grid grid-cols-[46px_minmax(0,1fr)] whitespace-pre overflow-hidden">
      <i className="relative pr-3.5 text-right not-italic text-ed-mute">
        {bad && (
          <span
            className={`absolute left-2.5 top-1/2 h-[9px] w-[9px] -translate-y-1/2 rounded-full transition-colors duration-300 ${
              fixed ? 'bg-ok' : 'bg-err'
            }`}
          />
        )}
        {n}
      </i>
      <span>{children}</span>
    </div>
  )
}

function BugSvg() {
  return (
    <svg viewBox="0 0 30 30" className="h-full w-full rotate-90 transition-transform duration-300">
      <g stroke="#d93a3f" strokeWidth="1.8" strokeLinecap="round" fill="none">
        <path className="bug-legs" d="M9 12 L4 9M9 16 L3 16M9 20 L4 23" />
        <path className="bug-legs b" d="M21 12 L26 9M21 16 L27 16M21 20 L26 23" />
        <path d="M13 6 L10 2M17 6 L20 2" />
      </g>
      <ellipse cx="15" cy="17" rx="7" ry="9" fill="#d93a3f" />
      <circle cx="15" cy="7.5" r="3.6" fill="#d93a3f" />
      <path d="M15 9 V26" stroke="#7a1e22" strokeWidth="1.2" />
      <circle cx="12" cy="15" r="1.3" fill="#7a1e22" />
      <circle cx="18" cy="20" r="1.3" fill="#7a1e22" />
    </svg>
  )
}
