import type { SandboxResponse } from "../types";
import { HelpCircle } from "lucide-react";

interface ConceptCardProps {
  sandbox: SandboxResponse;
  onLearnMore: () => void;
}

const difficultyColor = {
  beginner: "text-ok bg-ok/10",
  intermediate: "text-accent bg-accent/10",
  advanced: "text-err bg-err/10",
};

export default function ConceptCard({ sandbox, onLearnMore }: ConceptCardProps) {
  return (
    <div className="flex items-center justify-between px-3 md:px-6 py-2.5 border-b border-line bg-panel gap-2">
      {/* Left: concept info */}
      <div className="flex items-center gap-2 min-w-0 flex-wrap">
        <span className="text-sm font-medium truncate text-ink">
          {sandbox.concept}
        </span>

        <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${difficultyColor[sandbox.difficulty]}`}>
          {sandbox.difficulty}
        </span>

        <span className="text-xs flex-shrink-0 hidden sm:inline text-mute">
          {sandbox.estimatedMinutes} min
        </span>

        {/* Skill tags — hidden on mobile to save space */}
        {sandbox.skills?.map((skill) => (
          <span
            key={skill}
            className="hidden md:inline text-xs px-2 py-0.5 rounded border border-line bg-panel2 text-mute"
          >
            {skill}
          </span>
        ))}
      </div>

      {/* Learn More — always visible */}
      <button
        onClick={onLearnMore}
        className="flex items-center gap-1 text-xs transition border border-accent/30 text-accent hover:border-accent px-2.5 py-1 rounded-lg flex-shrink-0"
      >
        <HelpCircle size={13} />
        <span className="hidden sm:inline">Learn More</span>
      </button>
    </div>
  );
}
