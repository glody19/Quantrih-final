import React, { useMemo, useRef } from "react";
import { geoNaturalEarth1, geoPath, geoTransform } from "d3-geo";
import { useWorld, visitorCountryIds } from "./world";
import { placeBoxes, useCanvasLoop, type Box } from "./canvasLoop";
import { HUB } from "./useLiveVisitors";
import { groupPlaces } from "./AtlasMap";
import type { Visitor } from "../../../services/livePresence";

/**
 * Model 3, "3D map": the world map laid on a table, seen in perspective and swaying gently.
 * A candlestick rises out of every city with a visitor (taller when several people come from there),
 * arcs jump to Brussels, and a label floats above each candle.
 */

const PW = 1000; // plane size before the 3D transform
const PH = 520;
const GREEN = [22, 163, 74];
const RED = [220, 38, 38];

export function Map3D({ visitors, fr, regionName }: { visitors: Visitor[]; fr: boolean; regionName: (c: string) => string }) {
  const world = useWorld();
  const places = useMemo(() => groupPlaces(visitors), [visitors]);
  const lit = useMemo(() => visitorCountryIds(visitors.map((v) => v.country)), [visitors]);
  const born = useRef(new Map<string, number>());

  const ne = useMemo(() => {
    const p = geoNaturalEarth1();
    if (world) p.fitExtent([[0, 0], [PW, PH]], { type: "FeatureCollection", features: world.countries } as any);
    return p;
  }, [world]);

  const ref = useCanvasLoop((ctx, w, h, t) => {
    // 3D: sway around the vertical axis, tilt back, perspective
    const sway = Math.sin(t * 0.25) * 0.07;
    const tilt = 0.95; // radians
    const scale = Math.min(w / (PW * 0.95), (h * 1.5) / PH);
    const cx = w / 2;
    const cy = h * 0.6;
    const cosS = Math.cos(sway), sinS = Math.sin(sway);
    const T = (x: number, y: number): [number, number, number] => {
      let X = (x - PW / 2) * scale;
      let Y = (y - PH / 2) * scale;
      const rx = X * cosS - Y * sinS;
      const ry = X * sinS + Y * cosS;
      const depth = ry * Math.sin(tilt);
      const f = 900 / (900 + depth);
      return [cx + rx * f, cy + ry * Math.cos(tilt) * f, f];
    };
    const flat = geoTransform({ point(x, y) { const [a, b] = T(x, y); (this as any).stream.point(a, b); } });
    const proj = { stream: (s: any) => ne.stream(flat.stream(s)) };
    const path = geoPath(proj as any, ctx);
    const at = (lng: number, lat: number) => { const p = ne([lng, lat]) ?? [0, 0]; return T(p[0], p[1]); };

    if (world) {
      // thickness of the slab
      ctx.save(); ctx.translate(0, 5);
      ctx.beginPath(); path(world.land as any); ctx.fillStyle = "#CBD5E1"; ctx.fill();
      ctx.restore();
      ctx.beginPath(); for (const f of world.countries) path(f); ctx.fillStyle = "#EEF2F7"; ctx.fill();
      ctx.beginPath(); path(world.borders); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 0.7; ctx.stroke();
      const lf = world.countries.filter((f) => lit.has(String(f.id)));
      if (lf.length) {
        ctx.beginPath(); for (const f of lf) path(f);
        ctx.fillStyle = `rgba(59,130,246,${0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.2))})`;
        ctx.fill();
        ctx.strokeStyle = "rgba(37,99,235,0.8)"; ctx.lineWidth = 0.8; ctx.stroke();
      }
    }

    const [hx, hy] = at(HUB.lng, HUB.lat);

    // arcs, behind the candles
    places.forEach((p, i) => {
      const [x, y] = at(p.lng, p.lat);
      const d = Math.hypot(x - hx, y - hy);
      if (d < 8) return;
      const H = Math.min(140, d * 0.45);
      ctx.beginPath();
      for (let k = 0; k <= 30; k++) {
        const f = k / 30;
        const ax = x + (hx - x) * f;
        const ay = y + (hy - y) * f - H * Math.sin(Math.PI * f);
        k ? ctx.lineTo(ax, ay) : ctx.moveTo(ax, ay);
      }
      ctx.strokeStyle = "rgba(37,99,235,0.45)"; ctx.lineWidth = 1.2; ctx.stroke();
      const f = (t * 0.4 + i * 0.27) % 1;
      ctx.fillStyle = "#2563EB";
      ctx.beginPath(); ctx.arc(x + (hx - x) * f, y + (hy - y) * f - H * Math.sin(Math.PI * f), 2.6, 0, Math.PI * 2); ctx.fill();
    });

    // hub
    ctx.fillStyle = "#0F172A";
    ctx.save(); ctx.translate(hx, hy); ctx.scale(1, 0.5); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore();
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#0F172A";
    ctx.fillText("Quantrih", hx + 9, hy + 14);

    // candles, far ones first
    const now = t;
    const items = places.map((p, i) => ({ p, i, xy: at(p.lng, p.lat) })).sort((a, b) => a.xy[1] - b.xy[1]);
    const labels: { p: (typeof places)[number]; x: number; top: number; col: number[]; alpha: number }[] = [];
    items.forEach(({ p, i, xy: [x, y, f] }) => {
      if (!born.current.has(p.key)) born.current.set(p.key, now);
      const age = now - (born.current.get(p.key) ?? now);
      const grow = 1 - Math.pow(1 - Math.min(1, age / 1.4), 3);
      const bob = Math.sin(t * 1.8 + i) * 3;
      const H = (38 + Math.min(5, p.count) * 14) * f * grow + bob * grow;
      const bw = 12 * f;
      const col = i % 5 === 4 ? RED : GREEN;

      // rings on the ground
      for (let k = 0; k < 2; k++) {
        const g = (t * 0.5 + i * 0.3 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(37,99,235,${(1 - g) * 0.6})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(x, y, (6 + g * 26) * f, (3 + g * 13) * f * Math.cos(0.95) * 1.6, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // shadow
      ctx.fillStyle = "rgba(15,23,42,0.12)";
      ctx.beginPath(); ctx.ellipse(x + 6 * f, y + 1, bw * 0.9, bw * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      // wick
      ctx.strokeStyle = `rgb(${col.join(",")})`;
      ctx.lineWidth = 1.4 * f;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - H - 10 * f * grow); ctx.stroke();
      // body with a lit side and a shaded side
      const top = y - H;
      const bot = y - H * 0.25;
      const g = ctx.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0);
      g.addColorStop(0, `rgba(${col.join(",")},1)`);
      g.addColorStop(0.55, `rgba(${col.map((c) => Math.min(255, c + 50)).join(",")},1)`);
      g.addColorStop(1, `rgba(${col.map((c) => Math.round(c * 0.7)).join(",")},1)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - bw / 2, top, bw, bot - top);
      // top cap
      ctx.fillStyle = `rgba(${col.map((c) => Math.min(255, c + 80)).join(",")},1)`;
      ctx.beginPath(); ctx.ellipse(x, top, bw / 2, bw * 0.18, 0, 0, Math.PI * 2); ctx.fill();

      if (grow > 0.6 && labels.length < 6) labels.push({ p, x, top: top - 10 * f, col, alpha: Math.min(1, (grow - 0.6) / 0.4) });
    });

    // labels above the candles, pushed apart so they never overlap
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    const want: Box[] = labels.map((l) => {
      const title = `${l.p.mine ? (fr ? "Vous · " : "You · ") : ""}${l.p.city ?? (l.p.country ? regionName(l.p.country) : "")}`;
      const bw = Math.max(ctx.measureText(title).width, 62) + 14;
      return { x: l.x - bw / 2, y: l.top - 36, w: bw, h: 30 };
    });
    const placed = placeBoxes(want, { x: 2, y: 2, w: w - 4, h: h - 4 }, 5);
    placed.forEach((b, k) => {
      if (!b) return;
      const l = labels[k];
      const title = `${l.p.mine ? (fr ? "Vous · " : "You · ") : ""}${l.p.city ?? (l.p.country ? regionName(l.p.country) : "")}`;
      const sub = `${l.p.count} ${fr ? (l.p.count > 1 ? "connectés" : "connecté") : "online"}`;
      ctx.globalAlpha = l.alpha;
      if (Math.abs(b.y + b.h - (l.top - 6)) > 4 || Math.abs(b.x + b.w / 2 - l.x) > 4) {
        ctx.strokeStyle = "#94A3B8"; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(l.x, l.top); ctx.lineTo(Math.max(b.x + 6, Math.min(b.x + b.w - 6, l.x)), b.y + b.h); ctx.stroke();
      }
      ctx.shadowColor = "rgba(15,23,42,0.12)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#fff";
      ctx.beginPath(); (ctx as any).roundRect ? (ctx as any).roundRect(b.x, b.y, b.w, b.h, 6) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.font = "700 11px Inter, system-ui, sans-serif";
      ctx.fillStyle = "#0F172A"; ctx.fillText(title, b.x + 7, b.y + 13);
      ctx.font = "600 9.5px Inter, system-ui, sans-serif";
      ctx.fillStyle = `rgb(${l.col.join(",")})`; ctx.fillText(sub, b.x + 7, b.y + 25);
      ctx.globalAlpha = 1;
    });
  });

  return <canvas ref={ref} className="w-full aspect-[16/10] block" aria-label={fr ? "Carte 3D des visiteurs connectés" : "3D map of connected visitors"} />;
}
