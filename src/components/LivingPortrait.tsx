"use client";

import { useEffect, useRef } from "react";

type Props = {
  /**
   * Folder under /public. One row: f000.webp … f{count-1}.webp. Several rows: r0/f000.webp … (r0 = looking up,
   * last row = looking down). Columns run looking far (viewer's) left → far right in every row.
   */
  base: string;
  count: number;
  /** Column where he faces the camera */
  center: number;
  /** Rows of head tilt (1 = left/right only) and the row where he looks straight ahead */
  rows?: number;
  centerRow?: number;
  /** Content hash of the frame set: busts the browser cache when the frames are regenerated */
  version?: string;
  alt: string;
  className?: string;
  /** Hold off downloading the other frames (and tracking the pointer) until this turns true */
  active?: boolean;
};

const frameUrl = (base: string, rows: number, r: number, i: number, v?: string) =>
  `${base}/${rows > 1 ? `r${r}/` : ""}f${String(i).padStart(3, "0")}.webp${v ? `?v=${v}` : ""}`;

/**
 * "Living portrait": the head turns toward the cursor — left/right, and up/down when there are rows. The footage
 * is head-sweep clips cut into stills; the cursor picks the still (blending the nearest four), so it never stutters.
 * Frames may be cut out (transparent background): blends are additive with weights summing to 1, which mixes
 * transparent edges exactly instead of leaving a ghost outline.
 */
export default function LivingPortrait({
  base,
  count,
  center,
  rows = 1,
  centerRow = 0,
  version,
  alt,
  className = "relative",
  active = true,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const box = wrap.current;
    if (!active || !c || !box) return;
    // Needs a mouse to follow; touch screens and reduced-motion keep the still (and skip the frame download)
    if (!window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const imgs: HTMLImageElement[][] = Array.from({ length: rows }, () => []);
    let disposed = false;

    // straight-ahead frame first, then outward from it (closest poses first)
    const order: [number, number][] = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i < count; i++) order.push([r, i]);
    const dist = ([r, i]: [number, number]) => Math.abs(i - center) / count + Math.abs(r - centerRow) / rows;
    order.sort((a, b) => dist(a) - dist(b));
    for (const [r, i] of order) {
      const im = new Image();
      im.decoding = "async";
      im.src = frameUrl(base, rows, r, i, version);
      im.onload = () => {
        if (disposed) return;
        draw(cx, cy, true); // a closer frame may have just arrived
      };
      imgs[r][i] = im;
    }

    // object-fit: cover onto a DPR-sized canvas
    let w = 0;
    let h = 0;
    const resize = () => {
      const b = box.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.width = Math.round(b.width * dpr);
      h = c.height = Math.round(b.height * dpr);
      draw(cx, cy, true);
    };

    const ready = (r: number, j: number) => r >= 0 && r < rows && j >= 0 && j < count && imgs[r][j]?.complete && imgs[r][j].naturalWidth > 0;
    // nearest loaded frame in that row (or the straight-ahead row), while the rest are still arriving
    const nearest = (r: number, i: number): [number, number] | null => {
      for (const row of r === centerRow ? [r] : [r, centerRow]) {
        for (let d = 0; d < count; d++) {
          if (ready(row, i - d)) return [row, i - d];
          if (ready(row, i + d)) return [row, i + d];
        }
      }
      return null;
    };
    const cover = (im: HTMLImageElement) => {
      const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * s;
      const dh = im.naturalHeight * s;
      ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    };

    // x (column) and y (row) are fractional: blend the four surrounding frames so the turn glides
    let shownX = -1;
    let shownY = -1;
    let drawn = false;
    const draw = (x: number, y: number, force = false) => {
      if (!w) return;
      const qx = Math.round(x * 16) / 16; // skip redraws smaller than 1/16 of a frame
      const qy = Math.round(y * 16) / 16;
      if (qx === shownX && qy === shownY && !force) return;
      const x0 = Math.floor(qx);
      const y0 = Math.floor(qy);
      const fx = qx - x0;
      const fy = qy - y0;
      // weight per actual frame (several cells can fall back to the same loaded frame)
      const weights = new Map<HTMLImageElement, number>();
      for (const [r, i, wt] of [
        [y0, x0, (1 - fx) * (1 - fy)],
        [y0, x0 + 1, fx * (1 - fy)],
        [y0 + 1, x0, (1 - fx) * fy],
        [y0 + 1, x0 + 1, fx * fy],
      ] as const) {
        if (wt <= 0 || r >= rows || i >= count) continue;
        const n = nearest(r, i);
        if (!n) continue;
        const im = imgs[n[0]][n[1]];
        weights.set(im, (weights.get(im) ?? 0) + wt);
      }
      if (!weights.size) return;
      const total = [...weights.values()].reduce((a, b) => a + b, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const [im, wt] of weights) {
        ctx.globalAlpha = wt / total;
        cover(im);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      shownX = qx;
      shownY = qy;
      if (!drawn && still.current) {
        still.current.style.opacity = "0"; // the canvas has it now; the still would show through cut-out edges
        drawn = true;
      }
    };

    // pointer → target cell. Whole-window tracking, like the reference: he looks wherever the cursor is.
    let tx = center;
    let ty = centerRow;
    let cx = center;
    let cy = centerRow;
    let lastMove = performance.now();
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    // -1…1 around the straight-ahead index, scaled to however many frames lie on each side
    const spread = (t: number, mid: number, n: number) => (t < 0 ? mid + t * mid : mid + t * (n - 1 - mid));
    // row changes play as an eased dissolve of fixed length (from wherever the last one had got to)
    const ROW_MS = 320;
    let rowFrom = centerRow;
    let rowT0 = 0;
    const setRow = (r: number) => {
      if (r === ty) return;
      rowFrom = cy;
      rowT0 = performance.now();
      ty = r;
    };
    const onMove = (e: PointerEvent) => {
      const b = box.getBoundingClientRect();
      // full turn when the cursor is ~45% of the viewport away from the portrait's centre (sideways), ~40% up/down
      const sx = clamp((e.clientX - (b.left + b.width / 2)) / (window.innerWidth * 0.45));
      // up/down is measured from his eye line (about a quarter of the way down the frame), against the room there
      // is above / below it on screen — the eyes sit high, so "up" has far less room than "down"
      const eye = b.top + b.height * 0.24;
      const dy = e.clientY - eye;
      const sy = clamp(dy < 0 ? dy / Math.max(80, eye * 0.75) : dy / Math.max(80, (window.innerHeight - eye) * 0.75));
      tx = spread(sx, center, count);
      // rows come from different clips, so a half-way blend between two rows would show two heads: snap to the
      // nearest row (the loop dissolves quickly between them), with a little hysteresis so it doesn't flicker
      if (rows > 1) {
        const want = spread(sy, centerRow, rows);
        if (Math.abs(want - ty) > 0.55) setRow(Math.max(0, Math.min(rows - 1, Math.round(want))));
      }
      lastMove = performance.now();
    };
    const onLeave = () => {
      lastMove = 0; // window left → ease back to camera
    };

    let raf = 0;
    let visible = true;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      // idle for a while → look back at the camera
      if (now - lastMove > 2500) {
        tx = center;
        setRow(centerRow);
      }
      // ease toward the cursor (time-based, so it feels the same at 60 Hz and 120 Hz)
      const k = 1 - Math.exp(-dt / 120);
      cx += (tx - cx) * k;
      const p = Math.min(1, (now - rowT0) / ROW_MS);
      cy = rowFrom + (ty - rowFrom) * p * p * (3 - 2 * p); // smoothstep
      draw(cx, cy);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(box);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(loop);

    const img = still.current;
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      if (img) img.style.opacity = "";
    };
  }, [base, count, center, rows, centerRow, version, active]);

  return (
    <div ref={wrap} className={`overflow-hidden ${className}`}>
      {/* straight-ahead still as the no-JS / first-paint layer under the canvas */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={still}
        src={frameUrl(base, rows, centerRow, center, version)}
        alt={alt}
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover"
      />
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
    </div>
  );
}
