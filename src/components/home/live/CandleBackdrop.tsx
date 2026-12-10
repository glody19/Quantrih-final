import React from "react";
import { makeCandles, useCanvasLoop } from "./canvasLoop";

const TAPE = makeCandles(400, 42, 0);

/**
 * Decorative candlestick chart scrolling slowly to the left behind a section,
 * rising from the bottom left to the top right. Not market data: a backdrop.
 */
export function CandleBackdrop({ dark = true, colored = false, opacity = 1, className = "" }: { dark?: boolean; colored?: boolean; opacity?: number; className?: string }) {
  const ref = useCanvasLoop((ctx, w, h, t) => {
    const gap = w < 640 ? 10 : 14;
    const bw = gap * 0.5;
    const shift = t * 18;
    const first = Math.floor(shift / gap);
    const off = shift % gap;
    let prev: [number, number] | null = null;
    for (let k = 0; k * gap - off < w + gap; k++) {
      const i = (((first + k) % TAPE.length) + TAPE.length) % TAPE.length;
      if (!Number.isFinite(i)) break;
      const c = TAPE[i];
      const x = k * gap - off;
      const fx = x / w;
      const base = h * (0.95 - 0.55 * fx); // rising trend
      const H = h * 0.35;
      const yo = base - (c.o - 0.5) * H;
      const yc = base - (c.c - 0.5) * H;
      const up = c.c >= c.o;
      const fade = Math.min(1, fx * 1.6 + 0.1);
      const a = fade * opacity;
      const col = dark
        ? (up ? `rgba(34,211,238,${0.55 * a})` : `rgba(244,63,94,${0.5 * a})`)
        : colored
          ? (up ? `rgba(22,163,74,${0.45 * a})` : `rgba(220,38,38,${0.4 * a})`)
          : (up ? `rgba(15,23,42,${0.1 * a})` : `rgba(148,163,184,${0.16 * a})`);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, base - (c.h - 0.5) * H); ctx.lineTo(x, base - (c.l - 0.5) * H); ctx.stroke();
      ctx.fillStyle = col;
      if (dark) { ctx.shadowColor = up ? "rgba(34,211,238,0.6)" : "rgba(244,63,94,0.5)"; ctx.shadowBlur = 8; }
      ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1.5, Math.abs(yc - yo)));
      ctx.shadowBlur = 0;
      // price line through the closes
      if (prev) {
        ctx.strokeStyle = dark ? `rgba(96,165,250,${0.35 * a})` : colored ? `rgba(37,99,235,${0.25 * a})` : `rgba(15,23,42,${0.12 * a})`;
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(x, yc); ctx.stroke();
      }
      prev = [x, yc];
    }
  });
  return <canvas ref={ref} className={`absolute inset-0 w-full h-full pointer-events-none ${className}`} aria-hidden />;
}
