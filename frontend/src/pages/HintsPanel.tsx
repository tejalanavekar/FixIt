import { useState } from "react";
import { Lock, ShieldCheck, Copy, Check, BookOpen, CircleDot } from 'lucide-react';

interface HintsPanelProps {
  hints: string[];
  explanation: string;
  solutionCode: string;
  showSolution: boolean;
  language: string;
  onUseSolution: () => void;
}

type Tab = "hints" | "explanation" | "solution";

const TAB_LABEL: Record<Tab, string> = {
  hints: "Breakpoints",
  explanation: "Explanation",
  solution: "Solution",
};

export default function HintsPanel({
  hints,
  explanation,
  solutionCode,
  showSolution,
  onUseSolution,
}: HintsPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>("hints");
  const [revealedHints, setRevealedHints] = useState<number[]>([]);
  const [justCopied, setJustCopied] = useState(false);

  const handleUseSolution = () => {
    onUseSolution();
    setJustCopied(true);
    setTimeout(() => setJustCopied(false), 1500);
  };

  const revealHint = (index: number) => {
    if (!revealedHints.includes(index)) {
      setRevealedHints([...revealedHints, index]);
    }
  };

  return (
    <div className="h-full border-l border-line bg-panel flex flex-col">
      <div className="flex border-b border-line">
        {(["hints", "explanation", "solution"] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            disabled={tab === "solution" && !showSolution}
            className={`flex-1 py-3 text-sm font-medium transition flex items-center justify-center gap-1.5
              ${activeTab === tab ? "text-accent border-b-2 border-accent" : "text-mute hover:text-ink"}
              ${tab === "solution" && !showSolution ? "opacity-40 cursor-not-allowed" : ""}
            `}
          >
            {tab === "solution" && !showSolution && <Lock size={13} />}
            {TAB_LABEL[tab]}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "hints" && (
          <div className="space-y-3">
            <p className="text-xs mb-4 text-mute">
              Each hint is a breakpoint. Step into one only when you're stuck.
            </p>

            {hints.map((hint, index) => {
              const open = revealedHints.includes(index);
              return (
                <div key={index} className="border border-line rounded-lg p-3 bg-panel2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-ink flex items-center gap-1.5">
                      <CircleDot size={13} className={open ? "text-err" : "text-mute"} />
                      Breakpoint {index + 1}
                    </span>

                    {!open && (
                      <button
                        onClick={() => revealHint(index)}
                        className="text-sm font-medium text-accent hover:brightness-110 transition"
                      >
                        Step into
                      </button>
                    )}
                  </div>

                  {open ? (
                    <p className="text-sm leading-relaxed text-ink">{hint}</p>
                  ) : (
                    <div className="space-y-1">
                      <div className="h-2 rounded blur-sm bg-line" />
                      <div className="h-2 rounded blur-sm w-3/4 bg-line" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "explanation" && (
          <p className="text-sm leading-relaxed text-ink flex gap-2">
            <BookOpen size={16} className="flex-none mt-0.5 text-accent" />
            <span>{explanation}</span>
          </p>
        )}

        {activeTab === "solution" && showSolution && (
          <div>
            <div className="flex items-center justify-between mb-3 gap-2">
              <p className="text-accent text-sm flex items-center gap-1.5">
                <ShieldCheck size={14} /> Try to solve it yourself first!
              </p>
              <button
                onClick={handleUseSolution}
                className="flex-none text-xs font-semibold px-2 py-1 rounded transition text-accent hover:bg-panel2 flex items-center gap-1"
              >
                {justCopied ? <Check size={14} /> : <Copy size={14} />}
                {justCopied ? "Added to editor" : "Use this code"}
              </button>
            </div>

            <pre className="text-sm font-mono p-3 rounded-lg overflow-x-auto whitespace-pre-wrap bg-ed text-ok">
              {solutionCode}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
