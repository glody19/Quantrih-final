import React, { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LAND_ROWS, MAP_LAT_BOTTOM, MAP_LAT_TOP, MAP_STEP } from "./worldLandMask";
import { HUB, MY_ID } from "./useLiveVisitors";
import type { Visitor } from "../../../services/livePresence";

/**
 * Light model: a dotted world map in grey on white. Each visitor is a dark point with pulsing rings,
 * the land around it blinks, and a thin arc carries a spark from the visitor to Brussels.
 */

const CELL = 4;
const COLS = 360 / MAP_STEP;
const ROWS = LAND_ROWS.length;
const W = COLS * CELL;
const H = ROWS * CELL;
const INK = "#0F172A";

const LAND_DOTS: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  LAND_ROWS.forEach((hex, r) => {
    for (let i = 0; i < hex.length; i++) {
      const nib = parseInt(hex[i], 16);
      for (let b = 0; b < 4; b++) if (nib & (8 >> b)) out.push({ x: (i * 4 + b) * CELL + CELL / 2, y: r * CELL + CELL / 2 });
    }
  });
  return out;
})();

function project(lat: number, lng: number) {
  const x = ((lng + 180) / 360) * W;
  const y = ((MAP_LAT_TOP - lat) / (MAP_LAT_TOP - MAP_LAT_BOTTOM)) * H;
  return { x: Math.min(W - 2, Math.max(2, x)), y: Math.min(H - 2, Math.max(2, y)) };
}
const HUB_XY = project(HUB.lat, HUB.lng);

function Pulse({ x, y, count, delay }: { x: number; y: number; count: number; delay: number }) {
  const r = count > 1 ? 4.6 : 3.8;
  return (
    <>
      {[0, 1].map((k) => (
        <motion.circle key={k} cx={x} cy={y} fill="none" stroke={INK} strokeWidth={1} initial={{ r, opacity: 0.55 }} animate={{ r: r + 26, opacity: 0 }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut", delay: delay + k * 1.2 }} />
      ))}
      <motion.circle cx={x} cy={y} r={r} fill={INK} animate={{ opacity: [1, 0.35, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay }} />
    </>
  );
}

export function FlatMap({ visitors, fr, regionName, total }: { visitors: Visitor[]; fr: boolean; regionName: (c: string) => string; total: number }) {
  // visitors in the same 2° cell share one point
  const places = useMemo(() => {
    const m = new Map<string, { x: number; y: number; count: number; mine: boolean; cities: Set<string> }>();
    for (const v of visitors) {
      if (v.lat == null || v.lng == null) continue;
      const key = `${Math.round(v.lat / 2)}:${Math.round(v.lng / 2)}`;
      const p = m.get(key) ?? { ...project(v.lat, v.lng), count: 0, mine: false, cities: new Set<string>() };
      p.count++;
      if (v.id === MY_ID) p.mine = true;
      const where = [v.city, v.country ? regionName(v.country) : null].filter(Boolean).join(", ");
      if (where) p.cities.add(where);
      m.set(key, p);
    }
    return [...m.entries()].map(([key, p]) => {
      const R = CELL * 3.2;
      const dist = Math.hypot(p.x - HUB_XY.x, p.y - HUB_XY.y);
      const mx = (p.x + HUB_XY.x) / 2;
      const my = (p.y + HUB_XY.y) / 2 - Math.min(90, dist * 0.35);
      return {
        key,
        ...p,
        glow: LAND_DOTS.filter((d) => (d.x - p.x) ** 2 + (d.y - p.y) ** 2 <= R * R),
        arc: dist > 14 ? `M${p.x},${p.y} Q${mx},${my} ${HUB_XY.x},${HUB_XY.y}` : null,
      };
    });
  }, [visitors, regionName]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto relative" role="img" aria-label={fr ? `Carte des ${total} visiteurs en direct` : `Map of the ${total} live visitors`}>
      <g fill="#D3D9E1">
        {LAND_DOTS.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={1.25} />)}
      </g>
      <AnimatePresence>
        {places.map((p, i) => (
          <motion.g key={p.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <title>{p.mine ? (fr ? "Vous" : "You") : `${[...p.cities].join(" · ")}${p.count > 1 ? ` (${p.count})` : ""}`}</title>
            <motion.g fill={INK} animate={{ opacity: [0.15, 0.55, 0.15] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: (i % 5) * 0.35 }}>
              {p.glow.map((d, j) => <circle key={j} cx={d.x} cy={d.y} r={1.5} />)}
            </motion.g>
            {p.arc && (
              <>
                <motion.path d={p.arc} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={0.9} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1], delay: 0.2 + (i % 5) * 0.15 }} />
                <circle r={2} fill={INK}>
                  <animateMotion dur={`${2.6 + (i % 3) * 0.5}s`} repeatCount="indefinite" path={p.arc} begin={`${(i % 5) * 0.4}s`} />
                </circle>
              </>
            )}
            <Pulse x={p.x} y={p.y} count={p.count} delay={(i % 5) * 0.35} />
            {p.mine && (
              <text x={p.x} y={p.y - 11} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>
                {fr ? "Vous" : "You"}
              </text>
            )}
          </motion.g>
        ))}
      </AnimatePresence>
      <circle cx={HUB_XY.x} cy={HUB_XY.y} r={3} fill="#fff" stroke={INK} strokeWidth={1.5} />
    </svg>
  );
}
