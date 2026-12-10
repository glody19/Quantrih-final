import { useEffect, useRef } from "react";

export type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

/**
 * Runs `draw` on every animation frame while the canvas is on screen, at the device pixel ratio.
 * `t` is in seconds. With "reduce motion" the scene is drawn once and left still.
 */
export function useCanvasLoop(draw: DrawFn) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    let w = 0;
    let h = 0;
    const t0 = performance.now();

    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = (now: number) => {
      raf = 0;
      if (w > 0 && h > 0) {
        ctx.clearRect(0, 0, w, h);
        drawRef.current(ctx, w, h, reduce ? 6 : (now - t0) / 1000);
      }
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    size();
    const ro = new ResizeObserver(() => { size(); kick(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
    io.observe(canvas);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return ref;
}

/** deterministic pseudo random numbers, so the decorative candles look the same on every visit */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Candle { o: number; c: number; h: number; l: number }

/** a random walk of candles between 0 and 1, drifting upward */
export function makeCandles(n: number, seed: number, drift = 0.004): Candle[] {
  const rnd = seeded(seed);
  const out: Candle[] = [];
  let p = 0.35;
  for (let i = 0; i < n; i++) {
    const o = p;
    const c = Math.min(0.95, Math.max(0.05, o + (rnd() - 0.47) * 0.09 + drift));
    const h = Math.max(o, c) + rnd() * 0.03;
    const l = Math.min(o, c) - rnd() * 0.03;
    out.push({ o, c, h, l });
    p = c;
  }
  return out;
}
