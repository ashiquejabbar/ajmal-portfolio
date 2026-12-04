import type { ReactNode } from "react";

/**
 * Section header in camera-slate form: ● SC 04 · About — Director's note ──── TAKE 01.
 * Pairs with data-scene on the section, which the fixed viewfinder reads.
 */
export default function Slate({ scene, take = "01", className = "mb-14", children }: { scene: string; take?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`flex items-center gap-3 font-mono text-[11px] tracking-[0.2em] text-mute uppercase md:gap-4 ${className}`}>
      <span className="rec-dot text-rec">●</span>
      <span className="border border-line px-1.5 py-0.5 text-bone">SC {scene}</span>
      <span>{children}</span>
      <span className="h-px flex-1 bg-line" />
      <span className="hidden md:inline">Take {take}</span>
    </div>
  );
}
