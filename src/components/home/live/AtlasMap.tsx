import React, { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from "d3-geo";
import { useWorld, visitorCountryIds } from "./world";
import { placeBoxes } from "./canvasLoop";
import { HUB, MY_ID } from "./useLiveVisitors";
import type { Visitor } from "../../../services/livePresence";

/**
 * Model 1, "Atlas": a detailed flat map with every country drawn. Countries with a visitor turn blue
 * and breathe, each city pulses, a curved line carries a spark to Brussels, and callouts name the places.
 */

const W = 960;
const H = 500;
const BLUE = "#2563EB";

export interface Place { key: string; lat: number; lng: number; count: number; mine: boolean; city: string | null; country: string | null }

export function groupPlaces(visitors: Visitor[]): Place[] {
  const m = new Map<string, Place>();
  for (const v of visitors) {
    if (v.lat == null || v.lng == null) continue;
    const key = `${Math.round(v.lat / 2)}:${Math.round(v.lng / 2)}`;
    const p = m.get(key) ?? { key, lat: v.lat, lng: v.lng, count: 0, mine: false, city: v.city, country: v.country };
    p.count++;
    if (v.id === MY_ID) p.mine = true;
    m.set(key, p);
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

export function AtlasMap({ visitors, fr, regionName }: { visitors: Visitor[]; fr: boolean; regionName: (c: string) => string }) {
  const world = useWorld();

  const projection = useMemo(() => {
    const p = geoNaturalEarth1();
    if (world) p.fitExtent([[8, 8], [W - 8, H - 8]], { type: "FeatureCollection", features: world.countries } as any);
    return p;
  }, [world]);
  const path = useMemo(() => geoPath(projection), [projection]);

  const base = useMemo(() => {
    if (!world) return null;
    return {
      countries: world.countries.map((f) => ({ id: String(f.id), d: path(f) ?? "" })),
      borders: path(world.borders) ?? "",
      graticule: path(geoGraticule10()) ?? "",
    };
  }, [world, path]);

  const places = useMemo(() => groupPlaces(visitors), [visitors]);
  const lit = useMemo(() => visitorCountryIds(visitors.map((v) => v.country)), [visitors]);
  const hub = projection([HUB.lng, HUB.lat]) ?? [0, 0];

  const shapes = useMemo(() => places.map((p, i) => {
    const xy = projection([p.lng, p.lat]) ?? [0, 0];
    // great circle to Brussels, bowed upward a little so lines do not overlap the coasts
    const interp = geoInterpolate([p.lng, p.lat], [HUB.lng, HUB.lat]);
    const pts = Array.from({ length: 33 }, (_, k) => projection(interp(k / 32)) ?? [0, 0]);
    const dist = Math.hypot(xy[0] - hub[0], xy[1] - hub[1]);
    const bow = Math.min(60, dist * 0.25);
    const arc = dist > 10 ? "M" + pts.map(([x, y], k) => `${x.toFixed(1)},${(y - bow * Math.sin((Math.PI * k) / 32)).toFixed(1)}`).join("L") : null;
    return { ...p, x: xy[0], y: xy[1], arc, i };
  }), [places, projection, hub]);

  // callouts: 132 x 30 boxes beside their point, moved apart so none overlaps another or a dot
  const labels = useMemo(() => {
    const top = shapes.slice(0, 6);
    const dots = shapes.map((p) => ({ x: p.x - 7, y: p.y - 7, w: 14, h: 14 }));
    const want = top.map((p, i) => {
      const right = p.x < W * 0.7 ? i % 2 === 0 : false;
      return { x: right ? p.x + 34 : p.x - 34 - 132, y: p.y + (i % 3 === 0 ? -48 : i % 3 === 1 ? 20 : -15), w: 132, h: 30 };
    });
    const res = placeBoxes([...dots, ...want], { x: 0, y: 0, w: W, h: H }, 4).slice(dots.length);
    return top.map((p, i) => ({ p, box: res[i] }));
  }, [shapes]);


  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={fr ? "Carte des visiteurs connectés" : "Map of connected visitors"}>
        <defs>
          <linearGradient id="atlasArc" x1="0" x2="1">
            <stop offset="0%" stopColor={BLUE} stopOpacity={0.15} />
            <stop offset="100%" stopColor={BLUE} stopOpacity={0.8} />
          </linearGradient>
          <filter id="atlasShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.12" />
          </filter>
        </defs>

        {base && (
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
            <path d={base.graticule} fill="none" stroke="#EEF2F7" strokeWidth={0.6} />
            {base.countries.map((c) => (
              <path key={c.id + c.d.length} d={c.d} fill={lit.has(c.id) ? "#DBEAFE" : "#EDF1F6"} stroke={lit.has(c.id) ? "#93C5FD" : "none"} strokeWidth={0.8} />
            ))}
            <path d={base.borders} fill="none" stroke="#FFFFFF" strokeWidth={0.7} />
            {/* lit countries breathe */}
            {base.countries.filter((c) => lit.has(c.id)).map((c, i) => (
              <motion.path key={"g" + c.id} d={c.d} fill={BLUE} animate={{ opacity: [0.05, 0.28, 0.05] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: (i % 4) * 0.4 }} />
            ))}
          </motion.g>
        )}

        <AnimatePresence>
          {shapes.map((p, i) => (
            <motion.g key={p.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
              {p.arc && (
                <>
                  <motion.path d={p.arc} fill="none" stroke="url(#atlasArc)" strokeWidth={1.3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.3 + i * 0.12 }} />
                  <circle r={2.4} fill={BLUE}>
                    <animateMotion dur={`${2.4 + (i % 3) * 0.4}s`} repeatCount="indefinite" path={p.arc} begin={`${(i % 5) * 0.35}s`} />
                  </circle>
                </>
              )}
              {[0, 1].map((k) => (
                <motion.circle key={k} cx={p.x} cy={p.y} fill="none" stroke={BLUE} strokeWidth={1.2} initial={{ r: 4, opacity: 0.6 }} animate={{ r: 24, opacity: 0 }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut", delay: (i % 5) * 0.3 + k * 1.2 }} />
              ))}
              <circle cx={p.x} cy={p.y} r={p.count > 1 ? 5 : 4} fill={BLUE} stroke="#fff" strokeWidth={1.6} />

            </motion.g>
          ))}
        </AnimatePresence>

        {labels.map(({ p, box }, i) => {
          if (!box) return null;
          const ax = Math.max(box.x, Math.min(box.x + box.w, p.x));
          const ay = p.y < box.y ? box.y : p.y > box.y + box.h ? box.y + box.h : box.y + box.h / 2;
          const ex = p.x < box.x ? box.x : p.x > box.x + box.w ? box.x + box.w : ax;
          return (
            <motion.g key={"l" + p.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.9 + i * 0.15 }}>
              <line x1={p.x} y1={p.y} x2={ex} y2={ay} stroke="#94A3B8" strokeWidth={0.8} />
              <g filter="url(#atlasShadow)">
                <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={6} fill="#fff" stroke="#E2E8F0" strokeWidth={0.8} />
              </g>
              <text x={box.x + 9} y={box.y + 13} fontSize={10.5} fontWeight={700} fill="#0F172A">
                {p.mine ? (fr ? "Vous · " : "You · ") : ""}{(p.city ?? (p.country ? regionName(p.country) : "")).slice(0, 17)}
              </text>
              <text x={box.x + 9} y={box.y + 24} fontSize={9} fill="#64748B">
                {p.country ? regionName(p.country).slice(0, 15) : ""} · {p.count} {fr ? (p.count > 1 ? "connectés" : "connecté") : "online"}
              </text>
            </motion.g>
          );
        })}

        {/* Quantrih, Brussels */}
        <g>
          <rect x={hub[0] - 4} y={hub[1] - 4} width={8} height={8} rx={1.5} fill="#0F172A" transform={`rotate(45 ${hub[0]} ${hub[1]})`} />
          <text x={hub[0] + 9} y={hub[1] - 8} fontSize={10} fontWeight={700} fill="#0F172A" style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>Quantrih</text>
        </g>
      </svg>

      {/* legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-text-2">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: BLUE }} />{fr ? "Visiteur connecté" : "Connected visitor"}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-[#DBEAFE] border border-[#93C5FD]" />{fr ? `Pays représentés : ${lit.size}` : `Countries: ${lit.size}`}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-[2px] w-5 rounded" style={{ background: BLUE }} />{fr ? "Liaison vers Quantrih, Bruxelles" : "Link to Quantrih, Brussels"}</span>
      </div>
    </div>
  );
}
