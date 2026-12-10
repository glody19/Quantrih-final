import React, { useMemo } from "react";
import { isLand } from "./worldLandFine";
import { makeCandles, useCanvasLoop } from "./canvasLoop";
import { HUB, MY_ID } from "./useLiveVisitors";
import type { Visitor } from "../../../services/livePresence";

/**
 * A turning globe drawn on a canvas, two looks:
 * - "holo": land in cyan points, a ring of candlesticks orbiting the equator
 * - "network": land in faint points under a mesh of lines, arcs from each visitor to Brussels
 * Visitors are warm points with an expanding halo.
 */

const D2R = Math.PI / 180;
const TILT = 0.4; // radians: the north is a little toward the viewer

interface P3 { lat: number; lng: number }

function fibonacci(n: number): P3[] {
  const out: P3[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const lat = Math.asin(y) / D2R;
    let lng = ((g * i) / D2R) % 360;
    if (lng > 180) lng -= 360;
    out.push({ lat, lng });
  }
  return out;
}

/** orthographic projection with tilt; z > 0 faces the viewer */
function proj(lat: number, lng: number, rot: number) {
  const p = lat * D2R;
  const l = lng * D2R + rot;
  const cp = Math.cos(p);
  const x = cp * Math.sin(l);
  const y = Math.cos(TILT) * Math.sin(p) - Math.sin(TILT) * cp * Math.cos(l);
  const z = Math.sin(TILT) * Math.sin(p) + Math.cos(TILT) * cp * Math.cos(l);
  return { x, y, z };
}

// precomputed once for every globe on the page
const LAND_FINE = fibonacci(16000).filter((p) => isLand(p.lat, p.lng));
const LAND_SPARSE = fibonacci(7000).filter((p) => isLand(p.lat, p.lng));
const MESH = (() => {
  const pts = fibonacci(380);
  const v = pts.map((p) => {
    const a = p.lat * D2R;
    const b = p.lng * D2R;
    return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)];
  });
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  v.forEach((a, i) => {
    const near = v
      .map((b, j) => ({ j, d: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((x, y) => x.d - y.d)
      .slice(0, 3);
    for (const { j } of near) {
      const k = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (!seen.has(k)) { seen.add(k); edges.push([i, j]); }
    }
  });
  return { pts, edges };
})();
const RING = makeCandles(90, 7, 0);

/** points along the great circle from a to b, lifted above the surface in the middle */
function arc(a: P3, b: P3, steps = 40) {
  const va = [Math.cos(a.lat * D2R) * Math.cos(a.lng * D2R), Math.sin(a.lat * D2R), Math.cos(a.lat * D2R) * Math.sin(a.lng * D2R)];
  const vb = [Math.cos(b.lat * D2R) * Math.cos(b.lng * D2R), Math.sin(b.lat * D2R), Math.cos(b.lat * D2R) * Math.sin(b.lng * D2R)];
  const dot = Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const om = Math.acos(dot);
  const out: { lat: number; lng: number; lift: number }[] = [];
  for (let s = 0; s <= steps; s++) {
    const f = s / steps;
    const k1 = om < 1e-6 ? 1 - f : Math.sin((1 - f) * om) / Math.sin(om);
    const k2 = om < 1e-6 ? f : Math.sin(f * om) / Math.sin(om);
    const x = k1 * va[0] + k2 * vb[0];
    const y = k1 * va[1] + k2 * vb[1];
    const z = k1 * va[2] + k2 * vb[2];
    const n = Math.hypot(x, y, z) || 1;
    out.push({ lat: Math.asin(y / n) / D2R, lng: Math.atan2(z / n, x / n) / D2R, lift: 1 + Math.min(0.35, om * 0.22) * Math.sin(Math.PI * f) });
  }
  return out;
}

export function GlobeCanvas({ visitors, mode, fr }: { visitors: Visitor[]; mode: "holo" | "network"; fr: boolean }) {
  const arcs = useMemo(
    () => visitors.filter((v) => v.lat != null && v.lng != null).map((v) => ({ v, path: arc({ lat: v.lat!, lng: v.lng! }, HUB) })),
    [visitors],
  );

  const ref = useCanvasLoop((ctx, w, h, t) => {
    const R = Math.min(w, h) * 0.4;
    const cx = w / 2;
    const cy = h / 2;
    // start with Europe and Africa facing, then turn slowly eastward
    const rot = -15 * D2R - t * 0.05;
    const S = (p: { x: number; y: number }, k = 1) => [cx + p.x * R * k, cy - p.y * R * k] as const;

    // atmosphere
    const halo = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.35);
    halo.addColorStop(0, mode === "holo" ? "rgba(34,211,238,0.22)" : "rgba(96,165,250,0.20)");
    halo.addColorStop(1, "rgba(34,211,238,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2); ctx.fill();

    // candle ring, back half (holo)
    const ringRot = rot * 0.6 + t * 0.05;
    const drawRing = (front: boolean) => {
      const n = RING.length;
      for (let i = 0; i < n; i++) {
        const lng = (i / n) * 360;
        const p = proj(6, lng, ringRot);
        if ((p.z > 0) !== front) continue;
        const depth = 0.55 + 0.45 * (p.z + 1) / 2;
        const [x, y] = S(p, 1.2);
        const c = RING[i];
        const wob = Math.sin(t * 2.2 + i * 0.7) * 0.025;
        // candles ride a gentle wave around the ring; bodies are scaled up to read as candles
        const H = R * 0.32 * depth;
        const K = R * 2.4 * depth;
        const mid = y - (((c.o + c.c) / 2) - 0.5) * H;
        const yo = mid + ((c.c + wob - c.o) / 2) * K;
        const yc = mid - ((c.c + wob - c.o) / 2) * K;
        const up = c.c + wob >= c.o;
        const col = up ? "34,211,238" : "244,63,94";
        const a = front ? 0.95 : 0.16;
        ctx.strokeStyle = `rgba(${col},${a * 0.8})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, Math.min(yo, yc) - (c.h - Math.max(c.o, c.c)) * K - 2); ctx.lineTo(x, Math.max(yo, yc) + (Math.min(c.o, c.c) - c.l) * K + 2); ctx.stroke();
        ctx.fillStyle = `rgba(${col},${a})`;
        const bw = Math.max(2, R * 0.02 * depth);
        ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1.2, Math.abs(yc - yo)));
      }
    };
    if (mode === "holo") drawRing(false);

    // sphere body
    const body = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    body.addColorStop(0, mode === "holo" ? "rgba(14,52,92,0.95)" : "rgba(15,40,80,0.9)");
    body.addColorStop(1, "rgba(3,10,24,0.97)");
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    // graticule
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = mode === "holo" ? "rgba(34,211,238,0.12)" : "rgba(147,197,253,0.08)";
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let on = false;
      for (let lng = -180; lng <= 180; lng += 4) {
        const p = proj(lat, lng, rot);
        const [x, y] = S(p);
        if (p.z > 0) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false;
      }
      ctx.stroke();
    }
    for (let lng = -180; lng < 180; lng += 30) {
      ctx.beginPath();
      let on = false;
      for (let lat = -88; lat <= 88; lat += 4) {
        const p = proj(lat, lng, rot);
        const [x, y] = S(p);
        if (p.z > 0) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false;
      }
      ctx.stroke();
    }

    // land
    const land = mode === "holo" ? LAND_FINE : LAND_SPARSE;
    const dot = mode === "holo" ? Math.max(0.9, R / 260) : Math.max(0.8, R / 300);
    for (const q of land) {
      const p = proj(q.lat, q.lng, rot);
      if (p.z <= 0) continue;
      const [x, y] = S(p);
      ctx.fillStyle = mode === "holo" ? `rgba(125,233,255,${0.25 + 0.75 * p.z})` : `rgba(165,210,255,${0.3 + 0.6 * p.z})`;
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
    }

    // network mesh
    if (mode === "network") {
      const P = MESH.pts.map((q) => proj(q.lat, q.lng, rot));
      ctx.lineWidth = 0.7;
      for (const [i, j] of MESH.edges) {
        const a = P[i];
        const b = P[j];
        const z = (a.z + b.z) / 2;
        if (z < -0.2) continue;
        ctx.strokeStyle = `rgba(125,211,252,${z > 0 ? 0.06 + 0.2 * z : 0.03})`;
        const [x1, y1] = S(a, 1.02);
        const [x2, y2] = S(b, 1.02);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      P.forEach((p, i) => {
        if (p.z <= 0) return;
        const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + i * 1.7);
        const [x, y] = S(p, 1.02);
        ctx.fillStyle = `rgba(186,230,253,${(0.25 + 0.6 * p.z) * (0.5 + 0.5 * tw)})`;
        ctx.beginPath(); ctx.arc(x, y, 1.2 + tw * 0.8, 0, Math.PI * 2); ctx.fill();
      });

      // arcs to Brussels, with a spark travelling along each one
      arcs.forEach(({ path }, k) => {
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "rgba(251,191,36,0.55)";
        ctx.beginPath();
        let on = false;
        for (const q of path) {
          const p = proj(q.lat, q.lng, rot);
          const [x, y] = S(p, q.lift);
          if (p.z > -0.05) { on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; } else on = false;
        }
        ctx.stroke();
        const f = (t * 0.3 + k * 0.21) % 1;
        const q = path[Math.floor(f * (path.length - 1))];
        const p = proj(q.lat, q.lng, rot);
        if (p.z > -0.05) {
          const [x, y] = S(p, q.lift);
          ctx.fillStyle = "rgba(255,240,200,0.95)";
          ctx.shadowColor = "rgba(251,191,36,0.9)";
          ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
        }
      });
      const hp = proj(HUB.lat, HUB.lng, rot);
      if (hp.z > 0) {
        const [x, y] = S(hp);
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.font = "600 11px Inter, system-ui, sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fillText("Quantrih", x + 7, y + 4);
      }
    }

    // rim
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = mode === "holo" ? "rgba(103,232,249,0.65)" : "rgba(147,197,253,0.45)";
    ctx.shadowColor = mode === "holo" ? "rgba(34,211,238,0.9)" : "rgba(96,165,250,0.8)";
    ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;

    if (mode === "holo") drawRing(true);

    // visitors
    visitors.forEach((v, i) => {
      if (v.lat == null || v.lng == null) return;
      const p = proj(v.lat, v.lng, rot);
      if (p.z <= 0.02) return;
      const [x, y] = S(p);
      for (let k = 0; k < 2; k++) {
        const f = (t * 0.55 + i * 0.37 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(251,191,36,${(1 - f) * 0.8 * p.z})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 3 + f * 20, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = "#FFF7E0";
      ctx.shadowColor = "rgba(251,191,36,1)";
      ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (v.id === MY_ID) {
        ctx.font = "600 12px Inter, system-ui, sans-serif";
        ctx.fillStyle = "#fff";
        ctx.textAlign = "right";
        ctx.fillText(fr ? "Vous" : "You", x - 9, y - 8);
        ctx.textAlign = "left";
      }
    });
  });

  return <canvas ref={ref} className="w-full aspect-square block" aria-hidden />;
}
