"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { profile } from "@/data/site";
import { living } from "@/data/living";
import LivingPortrait from "./LivingPortrait";
import Timecode from "./monitor/Timecode";
import { scrollToTarget, useLenis } from "./SmoothScroll";

/** Lens focus-distance marks — cursor X racks through them */
const MARKS = [
  "0.45",
  "0.5",
  "0.6",
  "0.7",
  "0.8",
  "1",
  "1.2",
  "1.5",
  "2",
  "3",
  "5",
  "10",
  "∞",
];

/**
 * Out-of-focus lights (bokeh) in two depth layers: [left %, top %, size vw, colour, opacity].
 * Fixed values, so server and client render the same thing.
 */
type Orb = [number, number, number, string, number];
const WARM = "255,196,140";
const AMBER = "255,150,80";
const COOL = "150,190,255";
const BOKEH_FAR: Orb[] = [
  [8, 18, 6, WARM, 0.22],
  [22, 72, 4, AMBER, 0.18],
  [36, 12, 3, COOL, 0.14],
  [64, 20, 4, WARM, 0.18],
  [78, 64, 5, AMBER, 0.2],
  [90, 30, 3, COOL, 0.15],
  [52, 84, 4, WARM, 0.14],
  [14, 46, 3, COOL, 0.12],
];
const BOKEH_NEAR: Orb[] = [
  [4, 60, 14, AMBER, 0.16],
  [26, 8, 10, WARM, 0.12],
  [84, 12, 12, WARM, 0.14],
  [94, 78, 16, AMBER, 0.15],
  [70, 92, 9, COOL, 0.1],
];

/** Videographer · Photographer · Editor — red dots between, like a slate's separators */
function Disciplines({
  className = "",
  stacked = false,
}: {
  className?: string;
  stacked?: boolean;
}) {
  return (
    <p
      className={`flex font-sans font-medium tracking-wide text-bone [text-shadow:0_2px_14px_rgba(0,0,0,0.8)] ${stacked ? "flex-col gap-0.5" : "flex-wrap items-center gap-x-3"} ${className}`}
    >
      {profile.disciplines.map((d, i) => (
        <span key={d} className="flex items-center gap-3">
          {i > 0 && !stacked && (
            <span className="size-1.5 rounded-full bg-rec" />
          )}
          {stacked && <span className="size-1 rounded-full bg-rec" />}
          {d}
        </span>
      ))}
    </p>
  );
}

function Orbs({ list, blur }: { list: Orb[]; blur: number }) {
  return list.map(([x, y, s, c, base], i) => {
    const o = Math.min(1, base * 1.4);
    return (
      <span
        key={i}
        className="absolute rounded-full"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: `${s}vw`,
          height: `${s}vw`,
          transform: "translate(-50%, -50%)",
          background: `radial-gradient(circle, rgba(${c},${o}) 0%, rgba(${c},${o * 0.6}) 55%, rgba(${c},0) 72%)`,
          filter: `blur(${blur}px)`,
        }}
      />
    );
  });
}

/**
 * The background: a dark studio sweep with out-of-focus lights, a key light, monitor guides, scanlines and a
 * vignette. Moving the mouse shifts the layers a little, by depth — near lights more, far lights less, the key
 * light leans toward the cursor. The guides stay put, like an overlay on the monitor.
 */
function Backdrop() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (
      !el ||
      !window.matchMedia(
        "(pointer: fine) and (prefers-reduced-motion: no-preference)",
      ).matches
    )
      return;
    const layer = (sel: string, amount: number) => {
      const node = el.querySelector(sel);
      return {
        x: gsap.quickTo(node, "x", { duration: 1.4, ease: "power3" }),
        y: gsap.quickTo(node, "y", { duration: 1.4, ease: "power3" }),
        amount,
      };
    };
    // negative = moves against the cursor (feels further away), positive = with it
    const layers = [
      layer(".bg-far", -14),
      layer(".bg-near", -34),
      layer(".bg-key", 40),
    ];
    const move = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5; // -0.5 … 0.5
      const ny = e.clientY / window.innerHeight - 0.5;
      for (const l of layers) {
        l.x(nx * 2 * l.amount);
        l.y(ny * 2 * l.amount * 0.6);
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <div
      ref={root}
      aria-hidden
      className="hero-ambient pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* studio sweep: warm-dark centre falling off to black */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_42%,#1d1915_0%,#0e0c0a_45%,#050505_80%)]" />
      <div className="bg-far absolute -inset-[4%]">
        <Orbs list={BOKEH_FAR} blur={6} />
      </div>
      <div className="bg-near absolute -inset-[6%]">
        <Orbs list={BOKEH_NEAR} blur={18} />
      </div>
      {/* key light behind the subject */}
      <div className="bg-key absolute -inset-[5%] bg-[radial-gradient(ellipse_36%_52%_at_50%_45%,rgba(255,236,210,0.15),transparent_70%)]" />
      {/* monitor guides: thirds, centre cross, 90% safe area */}
      <div className="absolute inset-0 opacity-[0.07]">
        <span className="absolute inset-y-0 left-1/3 w-px bg-bone" />
        <span className="absolute inset-y-0 left-2/3 w-px bg-bone" />
        <span className="absolute inset-x-0 top-1/3 h-px bg-bone" />
        <span className="absolute inset-x-0 top-2/3 h-px bg-bone" />
        <span className="absolute inset-[5%] border border-dashed border-bone" />
      </div>
      <span className="absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 opacity-25 [background:linear-gradient(var(--bone),var(--bone))_center/1px_100%_no-repeat,linear-gradient(var(--bone),var(--bone))_center/100%_1px_no-repeat]" />
      <div className="scanlines absolute inset-0" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.85)_100%)]" />
    </div>
  );
}

/**
 * Hero — the field monitor on set. Cursor X racks the lens focus ring and turns his head; the autofocus box
 * follows the pointer; meters, histogram and timecode run. Out-of-focus lights drift with the mouse behind.
 */
export default function Hero({ ready }: { ready: boolean }) {
  const lenis = useLenis();
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const af = useRef<HTMLDivElement>(null);
  const hist = useRef<HTMLCanvasElement>(null);
  const [dist, setDist] = useState("2");

  // Intro: the iris opens, the HUD boots, the name slides in from both sides
  useGSAP(
    () => {
      if (!ready) return;
      if (prefersReducedMotion()) {
        gsap.set(frame.current, { clipPath: "circle(75% at 50% 50%)" });
        return;
      }
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      tl.fromTo(
        frame.current,
        { clipPath: "circle(0% at 50% 45%)" },
        { clipPath: "circle(75% at 50% 45%)", duration: 2, ease: "expo.inOut" },
      )
        .from(".hero-ambient", { opacity: 0, duration: 2 }, 0.4)
        .from(".hud", { opacity: 0, duration: 0.5, stagger: 0.05 }, "-=1")
        .from(
          ".hero-first",
          { xPercent: -30, opacity: 0, duration: 1.6 },
          "-=1.2",
        )
        .from(".hero-last", { xPercent: 30, opacity: 0, duration: 1.6 }, "<")
        .from(
          ".hero-sub",
          { y: 24, opacity: 0, stagger: 0.08, duration: 1 },
          "-=1",
        );
    },
    { scope: root, dependencies: [ready] },
  );

  // Scroll: names drift apart, the frame pulls back — a dolly-out
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "bottom top",
              scrub: 0.6,
            },
          })
          .to(".hero-first", { xPercent: -18, ease: "none" }, 0)
          .to(".hero-last", { xPercent: 18, ease: "none" }, 0)
          .to(frame.current, { yPercent: 10, scale: 0.88, ease: "none" }, 0)
          .to(".hero-sub", { opacity: 0, y: -40, ease: "none" }, 0);
      });
      // meters bounce like live audio
      mm.add(
        "(prefers-reduced-motion: no-preference) and (min-width: 768px)",
        () => {
          gsap.utils.toArray<HTMLElement>(".meter").forEach((m) =>
            gsap.to(m, {
              scaleY: "random(0.2, 1)",
              duration: 0.12,
              ease: "none",
              repeat: -1,
              repeatRefresh: true,
            }),
          );
        },
      );
    },
    { scope: root },
  );

  // Pointer → focus ring + autofocus box + distance readout
  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    const qr = gsap.quickTo(ring.current, "xPercent", {
      duration: 1,
      ease: "power3",
    });
    const qx = gsap.quickTo(af.current, "x", { duration: 0.5, ease: "power3" });
    const qy = gsap.quickTo(af.current, "y", { duration: 0.5, ease: "power3" });
    let last = "";
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      qr(-t * 50);
      qx(e.clientX - r.left);
      qy(e.clientY - r.top);
      const d = MARKS[Math.round(t * (MARKS.length - 1))];
      if (d !== last) setDist((last = d));
    };
    const enter = () => gsap.to(af.current, { opacity: 1, duration: 0.3 });
    const leave = () => gsap.to(af.current, { opacity: 0, duration: 0.3 });
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  // Luma histogram: 64 bins drifting a little, ~15 fps, only while the hero is on screen
  useEffect(() => {
    const c = hist.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !ready) return;
    const bins = Array.from(
      { length: 64 },
      (_, i) =>
        0.22 +
        0.6 * Math.exp(-((i - 22) ** 2) / 90) +
        0.35 * Math.exp(-((i - 50) ** 2) / 40),
    );
    let id = 0;
    const tick = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = "rgba(236,232,225,0.55)";
      const w = c.width / bins.length;
      bins.forEach((b, i) => {
        const v = Math.max(0.05, Math.min(1, b + (Math.random() - 0.5) * 0.08));
        bins[i] = b * 0.9 + v * 0.1;
        ctx.fillRect(i * w, c.height * (1 - v), w - 0.5, c.height * v);
      });
    };
    tick();
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id);
      if (e.isIntersecting && !prefersReducedMotion())
        id = window.setInterval(tick, 66);
    });
    io.observe(c);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, [ready]);

  return (
    <section
      ref={root}
      id="top"
      data-scene="01"
      data-scene-label="Monitor"
      className="on-media relative h-[100svh] min-h-[640px] overflow-hidden bg-[#050505]"
    >
      <Backdrop />

      <h1 className="sr-only">
        {profile.firstName} {profile.lastName}, {profile.role}
      </h1>

      {/* first name: in front and low on phones (the picture fills the width, keep the face clear), behind it on larger screens */}
      <p
        aria-hidden
        className="hero-first pointer-events-none absolute bottom-[30%] left-4 z-10 font-serif text-[24vw] leading-none text-bone/90 mix-blend-difference md:top-1/2 md:bottom-auto md:left-8 md:z-auto md:-translate-y-[62%] md:text-[17vw] md:mix-blend-normal"
      >
        {profile.firstName}
      </p>

      {/* designation, under the first name (desktop) */}
      <div className="hero-sub pointer-events-none absolute top-[calc(50%+7.5vw)] left-8 z-10 hidden md:block">
        <Disciplines className="text-[clamp(0.95rem,1.35vw,1.4rem)]" />
        <p className="mt-2 font-mono text-[10px] tracking-[0.3em] text-bone/55 uppercase">
          Dubai · UAE — Available for projects
        </p>
      </div>

      {/* the picture, opened by an iris */}
      <div
        ref={frame}
        data-cursor="Focus"
        className="absolute inset-0 flex items-center justify-center [clip-path:circle(0%_at_50%_45%)]"
      >
        {/* no frame box: he stands on the set. The picture ends mid-thigh and at his left hand — fade those edges. */}
        <div className="relative aspect-[9/16] h-[76svh] max-w-[86vw] [mask-image:linear-gradient(to_bottom,#000_72%,transparent_98%),linear-gradient(to_right,transparent_0%,#000_9%)] [mask-composite:intersect] md:h-[90svh] md:translate-y-[4svh]">
          <LivingPortrait
            {...living}
            active={ready}
            className="absolute inset-0 size-full"
          />
        </div>
      </div>

      {/* last name in front, inverted over the picture */}
      <p
        aria-hidden
        className="hero-last pointer-events-none absolute right-4 bottom-[18%] font-serif text-[24vw] leading-none italic mix-blend-difference md:right-8 md:bottom-[14%] md:text-[17vw]"
      >
        {profile.lastName}
      </p>

      {/* monitor overlay */}
      <div className="pointer-events-none absolute inset-0 font-mono text-[10px] tracking-[0.18em] text-bone uppercase">
        {(
          [
            "top-20 left-4 border-t border-l",
            "top-20 right-4 border-t border-r",
            "bottom-4 left-4 border-b border-l",
            "bottom-4 right-4 border-b border-r",
          ] as const
        ).map((c) => (
          <span
            key={c}
            className={`hud absolute size-8 border-bone/60 md:size-10 ${c}`}
          />
        ))}
        <div className="hud absolute top-24 left-1/2 flex -translate-x-1/2 items-center gap-2">
          <span className="rec-dot size-2 rounded-full bg-rec" /> REC
          <span className="text-bone/80">
            <Timecode running={ready} />
          </span>
        </div>
        <div className="hud absolute top-28 left-8 hidden space-y-1 text-bone/70 md:block">
          <p>A-CAM · Dubai</p>
          <p>S-Log3 / S-Gamut3.Cine</p>
          <p>4K 25p · 10-bit</p>
        </div>
        <div className="hud absolute top-28 right-8 hidden text-right text-bone/70 md:block">
          <canvas
            ref={hist}
            width={160}
            height={56}
            className="mb-2 ml-auto block h-14 w-40 border border-bone/20 bg-black/30"
          />
          <p>Luma</p>
        </div>
        <div className="hud absolute bottom-28 left-8 hidden h-24 items-end gap-1 md:flex">
          {[0, 1].map((i) => (
            <span
              key={i}
              className="meter block h-full w-1.5 origin-bottom bg-gradient-to-t from-emerald-400 via-yellow-300 to-rec"
            />
          ))}
          <span className="ml-2 text-bone/60">CH1/2</span>
        </div>
        <div className="hud absolute inset-x-8 bottom-16 hidden justify-between text-bone/85 md:flex">
          <span>1/50</span>
          <span>F1.8</span>
          <span>ISO 800</span>
          <span>5600K</span>
          <span className="text-rec">◎ {dist} m</span>
        </div>
        {/* lens focus ring */}
        <div className="hud absolute inset-x-0 bottom-6 hidden h-7 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_25%,#000_75%,transparent)] md:block">
          <div
            ref={ring}
            className="absolute top-0 left-1/2 flex h-full w-[200%] items-end"
          >
            {MARKS.map((m) => (
              <div
                key={m}
                className="flex flex-1 justify-center border-l border-bone/30 text-bone/70"
              >
                {m}
              </div>
            ))}
          </div>
          <span className="absolute top-0 left-1/2 h-full w-px bg-rec" />
        </div>
      </div>

      {/* autofocus box follows the pointer */}
      <div
        ref={af}
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 size-16 -translate-x-1/2 -translate-y-1/2 opacity-0"
      >
        <span className="absolute top-0 left-0 size-3 border-t border-l border-emerald-400" />
        <span className="absolute top-0 right-0 size-3 border-t border-r border-emerald-400" />
        <span className="absolute bottom-0 left-0 size-3 border-b border-l border-emerald-400" />
        <span className="absolute right-0 bottom-0 size-3 border-r border-b border-emerald-400" />
        <span className="absolute -bottom-4 left-0 font-mono text-[8px] tracking-widest whitespace-nowrap text-emerald-400">
          AF-C · FACE
        </span>
      </div>

      {/* calls to action */}
      <div className="absolute inset-x-4 bottom-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 md:inset-x-auto md:right-8 md:bottom-28 md:flex-col md:items-end">
        <Disciplines className="hero-sub w-full text-[13px] md:hidden" />
        <div className="hero-sub ml-auto flex items-center gap-4 md:flex-col md:items-end md:gap-3">
          <button
            onClick={() => scrollToTarget(lenis, "#work")}
            data-cursor="Roll"
            className="rounded-full bg-bone px-5 py-2.5 text-sm whitespace-nowrap text-[#0a0a09]"
          >
            Watch reels
          </button>
          <button
            onClick={() => scrollToTarget(lenis, "#portfolio")}
            className="hidden border-b border-bone/40 pb-0.5 text-sm md:inline"
          >
            See photographs
          </button>
        </div>
      </div>
    </section>
  );
}
