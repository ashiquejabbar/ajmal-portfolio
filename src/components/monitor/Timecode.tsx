"use client";

import { useEffect, useRef } from "react";

/** Running SMPTE-style timecode (25 fps). Touches the DOM only when the frame changes; stops off-screen. */
export default function Timecode({ running }: { running: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let raf = 0;
    let lastFrame = -1;
    let onScreen = true;
    const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
    const loop = () => {
      const t = (performance.now() - start) / 1000;
      const frame = Math.floor(t * 25); // 25 fps timecode — only touch the DOM when the frame changes
      if (frame !== lastFrame && ref.current) {
        lastFrame = frame;
        ref.current.textContent = `${pad(t / 3600)}:${pad((t / 60) % 60)}:${pad(t % 60)}:${pad(frame % 25)}`;
      }
      raf = onScreen ? requestAnimationFrame(loop) : 0;
    };
    // stop entirely once the hero is scrolled away
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen && !raf) raf = requestAnimationFrame(loop);
    });
    if (ref.current) io.observe(ref.current);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [running]);
  return <span ref={ref}>00:00:00:00</span>;
}
