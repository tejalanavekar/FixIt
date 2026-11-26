import { useEffect, useMemo, useRef } from 'react'
import Editor, { type OnMount, type BeforeMount } from '@monaco-editor/react'
import type { editor as MonacoEditorNS } from 'monaco-editor'
import { useEditorSettingsStore } from '../store/editorSettingsStore'

interface CodeEditorProps {
  value: string
  language: string
  onChange: (value: string | undefined) => void
  /** 1-based line to mark in the gutter — the first line where the broken
   *  code differs from the solution. Omit if there's nothing to mark. */
  markerLine?: number | null
  /** Marks that line green instead of red. */
  markerFixed?: boolean
  /** Flips once (false → true) to fire a small particle burst from the
   *  marker, for the moment a fix is confirmed correct. */
  celebrate?: boolean
}

const THEME_NAME = 'fixit-dark'

// The editor always reads like a real dark code editor, independent of the
// app's light/dark setting — see src/index.css's --ed-* tokens.
const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme(THEME_NAME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6f6a7c', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'c792ea' },
      { token: 'string', foreground: 'c3e88d' },
      { token: 'number', foreground: 'ffcb6b' },
      { token: 'type', foreground: '82aaff' },
      { token: 'function', foreground: '82aaff' },
      { token: 'identifier.function', foreground: '82aaff' },
    ],
    colors: {
      'editor.background': '#16151c',
      'editor.foreground': '#e6e3ee',
      'editor.lineHighlightBackground': '#1d1b25',
      'editorLineNumber.foreground': '#6f6a7c',
      'editorLineNumber.activeForeground': '#e6e3ee',
      'editorGutter.background': '#16151c',
      'editorCursor.foreground': '#4fd98f',
      'editor.selectionBackground': '#332f40',
    },
  })
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function CodeEditor({ value, language, onChange, markerLine, markerFixed, celebrate }: CodeEditorProps) {
  const { fontFamily, fontSize, tabSize, lineNumbers, wordWrap, minimap } = useEditorSettingsStore()
  const reducedMotion = useMemo(() => prefersReducedMotion(), [])
  const containerRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<MonacoEditorNS.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<MonacoEditorNS.IEditorDecorationsCollection | null>(null)
  const hasCelebratedRef = useRef(false)

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor
  }

  // Keep the gutter marker in sync with which line the bug is on, and
  // whether it's still open or fixed.
  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (!markerLine) {
      decorationsRef.current?.clear()
      return
    }
    const decoration: MonacoEditorNS.IModelDeltaDecoration = {
      range: { startLineNumber: markerLine, startColumn: 1, endLineNumber: markerLine, endColumn: 1 },
      options: {
        isWholeLine: false,
        glyphMarginClassName: markerFixed ? 'fixit-gutter-fixed' : 'fixit-gutter-bug',
        glyphMarginHoverMessage: { value: markerFixed ? 'Fixed' : 'The bug is on this line' },
      },
    }
    if (!decorationsRef.current) {
      decorationsRef.current = editor.createDecorationsCollection([decoration])
    } else {
      decorationsRef.current.set([decoration])
    }
  }, [markerLine, markerFixed])

  // A small burst of particles from the gutter marker, once, when the fix
  // is confirmed correct.
  useEffect(() => {
    if (!celebrate || hasCelebratedRef.current) return
    hasCelebratedRef.current = true
    if (reducedMotion) return
    const editor = editorRef.current
    const container = containerRef.current
    if (!editor || !container || !markerLine) return
    const domNode = editor.getDomNode()
    if (!domNode) return
    const top = editor.getTopForLineNumber(markerLine) - editor.getScrollTop()
    const editorRect = domNode.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const originX = editorRect.left - containerRect.left + 14
    const originY = editorRect.top - containerRect.top + top + 9
    for (let i = 0; i < 16; i++) {
      const spark = document.createElement('span')
      spark.className = 'splat'
      spark.style.left = `${originX}px`
      spark.style.top = `${originY}px`
      const angle = Math.random() * Math.PI * 2
      const dist = 24 + Math.random() * 46
      spark.style.setProperty('--x', `${Math.cos(angle) * dist}px`)
      spark.style.setProperty('--y', `${Math.sin(angle) * dist}px`)
      container.appendChild(spark)
      setTimeout(() => spark.remove(), 700)
    }
  }, [celebrate, markerLine, reducedMotion])

  useEffect(() => {
    if (!celebrate) hasCelebratedRef.current = false
  }, [celebrate])

  return (
    <div ref={containerRef} className="relative h-full w-full">
      <Editor
        height="100%"
        language={language}
        value={value}
        onChange={onChange}
        theme={THEME_NAME}
        beforeMount={defineTheme}
        onMount={handleMount}
        options={{
          fontSize,
          fontFamily: `${fontFamily}, monospace`,
          tabSize,
          minimap: { enabled: minimap },
          scrollBeyondLastLine: false,
          lineNumbers: lineNumbers ? 'on' : 'off',
          renderLineHighlight: 'line',
          padding: { top: 16 },
          wordWrap: wordWrap ? 'on' : 'off',
          glyphMargin: true,
        }}
      />
    </div>
  )
}
