import React, { useMemo, useRef } from "react";
import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from "d3-geo";
import { useWorld, visitorCountryIds } from "./world";
import { makeCandles, placeBoxes, useCanvasLoop, type Box } from "./canvasLoop";
import { HUB } from "./useLiveVisitors";
import { groupPlaces } from "./AtlasMap";
import type { Visitor } from "../../../services/livePresence";

/**
 * Model 2, "Globe": a light globe with every country drawn, turning slowly (and by hand with the mouse
 * or a finger). Countries with a visitor turn blue, a ring of green and red candlesticks orbits around it,
 * arcs rise toward Brussels and callouts name the cities on the visible side.
 */

const RING = makeCandles(84, 11, 0);
const TILT = -22; // degrees: the north leans toward the viewer
const BLUE = "#2563EB";

export function GlobeLight({ visitors, fr, regionName }: { visitors: Visitor[]; fr: boolean; regionName: (c: string) => string }) {
  const world = useWorld();
  const places = useMemo(() => groupPlaces(visitors), [visitors]);
  const lit = useMemo(() => visitorCountryIds(visitors.map((v) => v.country)), [visitors]);
  const litFeatures = useMemo(() => (world ? world.countries.filter((f) => lit.has(String(f.id))) : []), [world, lit]);
  const arcs = useMemo(() => places.map((p) => {
    const f = geoInterpolate([p.lng, p.lat], [HUB.lng, HUB.lat]);
    return Array.from({ length: 41 }, (_, k) => f(k / 40));
  }), [places]);

  // hand rotation with inertia
  const drag = useRef({ on: false, x: 0, y: 0, dLng: 0, dLat: 0, v: 0, last: 0 });
  const graticule = useMemo(() => geoGraticule10(), []);

  const ref = useCanvasLoop((ctx, w, h, t) => {
    const R = Math.min(w, h) * 0.36;
    const cx = w / 2;
    const cy = h / 2 - R * 0.02;
    const d = drag.current;
    if (!d.on) { d.dLng += d.v; d.v *= 0.95; }
    const lng0 = 35 - t * 6 + d.dLng; // Europe and Africa come into view first, then Asia
    const lat0 = Math.max(-60, Math.min(60, TILT + d.dLat));
    const proj = geoOrthographic().scale(R).translate([cx, cy]).rotate([lng0, lat0]).clipAngle(90);
    const path = geoPath(proj, ctx);
    const center: [number, number] = [-lng0, -lat0];
    const visible = (lng: number, lat: number) => geoDistance([lng, lat], center) < Math.PI / 2 - 0.02;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);

    // ground shadow
    const sh = ctx.createRadialGradient(cx, cy + R * 1.12, 0, cx, cy + R * 1.12, R * 0.9);
    sh.addColorStop(0, "rgba(15,23,42,0.16)");
    sh.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = sh;
    ctx.save(); ctx.translate(cx, cy + R * 1.12); ctx.scale(1, 0.18); ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.restore(); ctx.fill();

    // candle ring: an ellipse around the globe, back half first
    const ring = (front: boolean) => {
      const n = RING.length;
      const a0 = t * 0.18;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2;
        const z = Math.sin(a);
        if ((z > 0) !== front) continue;
        const x = cx + Math.cos(a) * R * 1.32;
        const y = cy + R * 0.18 + z * R * 0.3;
        const depth = 0.65 + 0.35 * (z + 1) / 2;
        const c = RING[i];
        const wob = Math.sin(t * 2 + i * 0.9) * 0.02;
        const K = R * 2.6 * depth;
        const mid = y - (((c.o + c.c) / 2) - 0.5) * R * 0.3;
        const yo = mid + ((c.c + wob - c.o) / 2) * K;
        const yc = mid - ((c.c + wob - c.o) / 2) * K;
        const up = c.c + wob >= c.o;
        const alpha = front ? 0.95 : 0.3;
        const col = up ? `rgba(22,163,74,${alpha})` : `rgba(220,38,38,${alpha})`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, Math.min(yo, yc) - 4 * depth); ctx.lineTo(x, Math.max(yo, yc) + 4 * depth); ctx.stroke();
        ctx.fillStyle = col;
        const bw = Math.max(2.2, R * 0.022 * depth);
        ctx.fillRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1.5, Math.abs(yc - yo)));
      }
    };
    ring(false);

    // sphere
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(1, "#E6ECF4");
    ctx.fillStyle = g;
    ctx.beginPath(); path({ type: "Sphere" } as any); ctx.fill();

    ctx.beginPath(); path(graticule); ctx.strokeStyle = "rgba(148,163,184,0.25)"; ctx.lineWidth = 0.6; ctx.stroke();

    if (world) {
      ctx.beginPath();
      for (const f of world.countries) path(f);
      ctx.fillStyle = "#D9E1EC";
      ctx.fill();
      ctx.beginPath(); path(world.borders); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 0.7; ctx.stroke();
      if (litFeatures.length) {
        ctx.beginPath();
        for (const f of litFeatures) path(f);
        ctx.fillStyle = `rgba(59,130,246,${0.35 + 0.25 * pulse})`;
        ctx.fill();
        ctx.strokeStyle = "rgba(37,99,235,0.9)"; ctx.lineWidth = 0.9; ctx.stroke();
      }
    }

    // rim
    ctx.beginPath(); path({ type: "Sphere" } as any); ctx.strokeStyle = "#CBD5E1"; ctx.lineWidth = 1.2; ctx.stroke();

    // arcs rising to Brussels, with a spark
    arcs.forEach((pts, k) => {
      const lift = (f: number) => 1 + 0.18 * Math.sin(Math.PI * f);
      const toXY = (p: [number, number], f: number) => {
        const r = proj.rotate();
        const pr = geoOrthographic().scale(R * lift(f)).translate([cx, cy]).rotate(r).clipAngle(180);
        return pr(p) as [number, number];
      };
      ctx.beginPath();
      let on = false;
      pts.forEach((p, i) => {
        const f = i / (pts.length - 1);
        if (!visible(p[0], p[1]) && lift(f) < 1.05) { on = false; return; }
        if (!visible(p[0], p[1])) { on = false; return; }
        const [x, y] = toXY(p, f);
        on ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        on = true;
      });
      ctx.strokeStyle = "rgba(37,99,235,0.55)"; ctx.lineWidth = 1.3; ctx.stroke();
      const f = (t * 0.35 + k * 0.23) % 1;
      const p = pts[Math.floor(f * (pts.length - 1))];
      if (visible(p[0], p[1])) {
        const [x, y] = toXY(p, f);
        ctx.fillStyle = BLUE;
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Quantrih, Brussels
    if (visible(HUB.lng, HUB.lat)) {
      const [x, y] = proj([HUB.lng, HUB.lat]) as [number, number];
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#0F172A"; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore();
    }

    // visitors with callouts
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    const cands: { p: (typeof places)[number]; x: number; y: number }[] = [];
    const boxes0: Box[] = [];
    places.forEach((p, i) => {
      if (!visible(p.lng, p.lat)) return;
      const [x, y] = proj([p.lng, p.lat]) as [number, number];
      for (let k = 0; k < 2; k++) {
        const f = (t * 0.5 + i * 0.31 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(37,99,235,${(1 - f) * 0.7})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 4 + f * 20, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = BLUE;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, p.count > 1 ? 5 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (cands.length < 5) cands.push({ p, x, y });
    });

    // callouts beside the globe, pushed apart so they never overlap
    const boxes: Box[] = cands.map(({ p, x, y }) => {
      const title = `${p.mine ? (fr ? "Vous · " : "You · ") : ""}${p.city ?? (p.country ? regionName(p.country) : "")}`;
      const sub = `${p.country ? regionName(p.country) : ""} · ${p.count} ${fr ? (p.count > 1 ? "connectés" : "connecté") : "online"}`;
      ctx.font = "700 11px Inter, system-ui, sans-serif";
      const w1 = ctx.measureText(title).width;
      ctx.font = "500 9.5px Inter, system-ui, sans-serif";
      const w2 = ctx.measureText(sub).width;
      const bw = Math.max(w1, w2) + 16;
      const dx = x - cx;
      const dy = y - cy;
      const len = Math.hypot(dx, dy) || 1;
      const ex = cx + (dx / len) * R * 1.12;
      const ey = cy + (dy / len) * R * 1.12;
      const right = ex >= cx;
      (cands as any)[boxes0.length] = { ...(cands as any)[boxes0.length], title, sub };
      const b = { x: right ? ex + 14 : ex - 14 - bw, y: ey - 16, w: bw, h: 32 };
      boxes0.push(b);
      return b;
    });
    const placed = placeBoxes(boxes, { x: 2, y: 2, w: w - 4, h: h - 4 }, 6);
    placed.forEach((b, k) => {
      if (!b) return;
      const c = cands[k] as any;
      const right = b.x + b.w / 2 >= c.x;
      const ax = right ? b.x : b.x + b.w;
      const ay = b.y + b.h / 2;
      ctx.strokeStyle = "#94A3B8"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(ax + (right ? -10 : 10), ay); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.shadowColor = "rgba(15,23,42,0.12)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#fff";
      ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(b.x, b.y, b.w, b.h, 6) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = "#E2E8F0"; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = "#0F172A"; ctx.font = "700 11px Inter, system-ui, sans-serif"; ctx.fillText(c.title, b.x + 8, b.y + 13);
      ctx.fillStyle = "#64748B"; ctx.font = "500 9.5px Inter, system-ui, sans-serif"; ctx.fillText(c.sub, b.x + 8, b.y + 26);
    });

    ring(true);
  });

  return (
    <canvas
      ref={ref}
      className="w-full aspect-[4/3] block cursor-grab active:cursor-grabbing touch-pan-y"
      aria-label={fr ? "Globe des visiteurs connectés" : "Globe of connected visitors"}
      onPointerDown={(e) => { const d = drag.current; d.on = true; d.x = e.clientX; d.y = e.clientY; d.v = 0; d.last = performance.now(); (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d.on) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        d.x = e.clientX; d.y = e.clientY;
        d.dLng += dx * 0.35;
        d.dLat -= dy * 0.25;
        d.v = dx * 0.35;
      }}
      onPointerUp={() => { drag.current.on = false; }}
      onPointerCancel={() => { drag.current.on = false; }}
    />
  );
}
