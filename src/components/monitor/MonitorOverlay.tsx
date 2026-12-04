"use client";

import { useEffect, useState } from "react";
import Timecode from "./Timecode";

/**
 * Site-wide viewfinder: corner brackets framing the screen, and a readout of the scene being looked at
 * (from data-scene / data-scene-label on each section) with a running timecode. Hidden over the hero,
 * which draws its own, fuller monitor.
 */
export default function MonitorOverlay({ ready }: { ready: boolean }) {
  const [scene, setScene] = useState<{ n: string; label: string } | null>(null);

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-scene]");
    // the scene crossing the middle of the screen is "on air"
    const io = new IntersectionObserver(
      (list) => {
        for (const it of list) {
          if (!it.isIntersecting) continue;
          const el = it.target as HTMLElement;
          setScene(el.dataset.scene === "01" ? null : { n: el.dataset.scene ?? "", label: el.dataset.sceneLabel ?? "" });
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const on = ready && !!scene;
  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-0 z-[55] font-mono text-[10px] tracking-[0.2em] text-bone uppercase transition-opacity duration-700 ${on ? "opacity-100" : "opacity-0"}`}
    >
      {(["top-3 left-3 border-t border-l", "top-3 right-3 border-t border-r", "bottom-3 left-3 border-b border-l", "bottom-3 right-3 border-b border-r"] as const).map((c) => (
        <span key={c} className={`absolute size-4 border-bone/50 md:size-5 ${c}`} />
      ))}
      <div className="absolute bottom-6 left-6 hidden items-center gap-2 md:flex">
        <span className="rec-dot size-1.5 rounded-full bg-rec" />
        <span>SC {scene?.n}</span>
        <span className="text-bone/60">· {scene?.label}</span>
        <span className="ml-2 text-bone/60">
          <Timecode running={on} />
        </span>
      </div>
    </div>
  );
}
