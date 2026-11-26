import type { SandboxResponse } from "../types"
import { X, BookOpen, Lightbulb, Workflow, Code2 } from 'lucide-react'

interface ConceptDrawerProps {
  sandbox: SandboxResponse
  isOpen: boolean
  onClose: () => void
}

export default function ConceptDrawer({ sandbox, isOpen, onClose }: ConceptDrawerProps) {
  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/50 z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-96 max-w-full bg-panel border-l border-line z-50 overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-line">
          <h2 className="text-ink font-semibold font-display">{sandbox.concept}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-mute hover:text-ink transition"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">

          {/* Overview */}
          <div>
            <h3 className="text-accent text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <BookOpen size={13} /> Overview
            </h3>
            <p className="text-mute text-sm leading-relaxed">
              {sandbox.conceptOverview}
            </p>
          </div>

          {/* Real World Analogy */}
          <div>
            <h3 className="text-accent text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Lightbulb size={13} /> Real World Analogy
            </h3>
            <div className="bg-panel2 border border-line rounded-lg p-4">
              <p className="text-mute text-sm leading-relaxed">
                {sandbox.realWorldAnalogy}
              </p>
            </div>
          </div>

          {/* Request Flow */}
          <div>
            <h3 className="text-accent text-xs font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Workflow size={13} /> How It Works
            </h3>
            <p className="text-mute text-sm leading-relaxed">
              {sandbox.requestFlow}
            </p>
          </div>

          {/* Syntax Breakdown */}
          <div>
            <h3 className="text-accent text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Code2 size={13} /> Syntax Breakdown
            </h3>
            <div className="space-y-3">
              {sandbox.syntaxBreakdown.map((item, index) => (
                <div key={index} className="bg-ed border border-ed-line rounded-lg p-3">
                  <code className="text-ed-ink text-xs font-mono block mb-1">
                    {item.syntax}
                  </code>
                  <p className="text-ed-mute text-xs leading-relaxed">
                    {item.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </>
  )
}
