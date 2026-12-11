import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from "d3-geo";
import { US_STATES, useWorld, visitorCountryIds } from "./world";
import { placeBoxes } from "./canvasLoop";
import { MarketHours } from "./MarketHours";
import { HUB, MY_ID } from "./useLiveVisitors";
import type { Visitor } from "../../../services/livePresence";

import { tx, pickLang } from "../../../i18n";
/**
 * "Atlas": a detailed flat map with every country drawn. Countries with a visitor turn blue and breathe,
 * each city pulses, a dotted line flows from it to Quantrih in Brussels, and callouts name the places.
 * Every few seconds the map zooms on the busiest region (Europe, North America...) and back out.
 */

const W = 960;
const H = 500;
const BLUE = "#2563EB";

export interface Place { key: string; lat: number; lng: number; count: number; mine: boolean; city: string | null; country: string | null; region: string | null }

export function groupPlaces(visitors: Visitor[]): Place[] {
  const m = new Map<string, Place>();
  for (const v of visitors) {
    if (v.lat == null || v.lng == null) continue;
    const key = `${Math.round(v.lat / 2)}:${Math.round(v.lng / 2)}`;
    const p = m.get(key) ?? { key, lat: v.lat, lng: v.lng, count: 0, mine: false, city: v.city, country: v.country, region: v.region ?? null };
    p.count++;
    if (v.id === MY_ID) p.mine = true;
    m.set(key, p);
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

export function AtlasMap({ visitors, fr, regionName, monthCountries = [] }: { visitors: Visitor[]; fr: boolean; regionName: (c: string) => string; monthCountries?: string[] }) {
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
      states: world.states.map((f) => ({ name: f.properties.name, d: path(f) ?? "", c: path.centroid(f), area: path.area(f) })),
      stateBorders: path(world.stateBorders) ?? "",
    };
  }, [world, path]);

  const places = useMemo(() => groupPlaces(visitors), [visitors]);
  const lit = useMemo(() => visitorCountryIds([...visitors.map((v) => v.country), ...monthCountries]), [visitors, monthCountries]);
  // US states with a visitor, by name
  const litStates = useMemo(() => new Set(visitors.filter((v) => v.country === "US" && v.region && US_STATES[v.region]).map((v) => US_STATES[v.region!])), [visitors]);
  const hub = projection([HUB.lng, HUB.lat]) ?? [0, 0];

  // zoom targets: the regions with the most visitors (Europe and North America when nobody is there yet)
  const targets = useMemo(() => {
    const score = REGIONS.map((r) => ({ r, n: visitors.filter((v) => v.lat != null && v.lng != null && v.lng >= r.box[0] && v.lng <= r.box[2] && v.lat >= r.box[1] && v.lat <= r.box[3]).length }));
    const busy = score.filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.r);
    const list = (busy.length ? busy : REGIONS.slice(0, 2)).slice(0, 3);
    return list.map((r) => {
      const a = projection([r.box[0], r.box[3]]) ?? [0, 0];
      const b = projection([r.box[2], r.box[1]]) ?? [W, H];
      let w = b[0] - a[0];
      let h = b[1] - a[1];
      const cx = a[0] + w / 2;
      const cy = a[1] + h / 2;
      if (w / h > W / H) h = (w * H) / W; else w = (h * W) / H;
      return { id: r.id, vb: [cx - w / 2, cy - h / 2, w, h] };
    });
  }, [visitors, projection]);

  // world 7 s, region 5 s, world 7 s, next region 5 s...
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setStep((s) => s + 1), step % 2 === 0 ? 7000 : 5000);
    return () => window.clearTimeout(id);
  }, [step]);
  const zoom = step % 2 === 1 ? targets[Math.floor(step / 2) % Math.max(1, targets.length)] : null;
  const vb = zoom ? zoom.vb : [0, 0, W, H];
  // zoom factor of the viewBox as it animates: dots and text are divided by it so they keep their size
  const [k, setK] = useState(1);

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


  const vbStr = vb.map((n) => n.toFixed(1)).join(" ");

  // countries drawn once: the zoom re-renders the component on every frame
  const baseLayer = useMemo(() => base && (
<motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
            <path d={base.graticule} fill="none" stroke="#EEF2F7" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
            {base.countries.map((c) => (
              <path key={c.id + c.d.length} d={c.d} fill={lit.has(c.id) ? "#DBEAFE" : "#EDF1F6"} stroke={lit.has(c.id) ? "#93C5FD" : "none"} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={base.borders} fill="none" stroke="#FFFFFF" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
            {/* the United States, state by state */}
            {base.states.filter((st) => litStates.has(st.name)).map((st) => (
              <path key={"s" + st.name} d={st.d} fill="#BFDBFE" />
            ))}
            <path d={base.stateBorders} fill="none" stroke="#FFFFFF" strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
            {/* lit countries breathe */}
            {base.countries.filter((c) => lit.has(c.id) && c.id !== "840").map((c, i) => (
              <motion.path key={"g" + c.id} d={c.d} fill={BLUE} animate={{ opacity: [0.04, 0.22, 0.04] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: (i % 4) * 0.5 }} />
            ))}
            {/* in the US, only the visitors' states breathe */}
            {base.states.filter((st) => litStates.has(st.name)).map((st, i) => (
              <motion.path key={"gs" + st.name} d={st.d} fill={BLUE} animate={{ opacity: [0.06, 0.3, 0.06] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: (i % 4) * 0.5 }} />
            ))}
          </motion.g>
  ), [base, lit, litStates]);

  return (
    <div className="relative">
      <style>{`@keyframes qhFlow { to { stroke-dashoffset: -14 } }`}</style>
      <motion.svg
        viewBox={`0 0 ${W} ${H}`}
        animate={{ viewBox: vbStr }}
        transition={{ duration: 2.2, ease: [0.65, 0, 0.35, 1] }}
        onUpdate={(l: any) => { const w = Number(String(l.viewBox ?? "").split(" ")[2]); if (w > 0) setK(W / w); }}
        className="w-full h-auto"
        role="img"
        aria-label={tx("Map of connected visitors", "Carte des visiteurs connectés")}
      >
        <defs>
          <filter id="atlasShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.12" />
          </filter>
        </defs>

        {baseLayer}

        <AnimatePresence>
          {shapes.map((p, i) => (
            <motion.g key={p.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
              {/* fine dotted line flowing toward Quantrih */}
              {p.arc && (
                <motion.path
                  d={p.arc}
                  fill="none"
                  stroke={BLUE}
                  strokeOpacity={0.7}
                  strokeWidth={1.1}
                  strokeLinecap="round"
                  strokeDasharray="0.1 6.9"
                  vectorEffect="non-scaling-stroke"
                  style={{ animation: `qhFlow ${1.4 + (i % 3) * 0.3}s linear infinite` }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 1.2, delay: 0.3 + i * 0.12 }}
                />
              )}
              <g transform={`translate(${p.x} ${p.y}) scale(${1 / k})`}>
                {[0, 1].map((n) => (
                  <motion.circle key={n} cx={0} cy={0} fill="none" stroke={BLUE} strokeWidth={0.8} initial={{ r: 3, opacity: 0.5 }} animate={{ r: 16, opacity: 0 }} transition={{ duration: 2.8, repeat: Infinity, ease: "easeOut", delay: (i % 5) * 0.35 + n * 1.4 }} />
                ))}
                <circle cx={0} cy={0} r={p.count > 1 ? 3.6 : 3} fill={BLUE} stroke="#fff" strokeWidth={1.2} />
              </g>
            </motion.g>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {!zoom && k < 1.03 && labels.map(({ p, box }, i) => {
            if (!box) return null;
            const ax = Math.max(box.x, Math.min(box.x + box.w, p.x));
            const ay = p.y < box.y ? box.y : p.y > box.y + box.h ? box.y + box.h : box.y + box.h / 2;
            const ex = p.x < box.x ? box.x : p.x > box.x + box.w ? box.x + box.w : ax;
            return (
              <motion.g key={"l" + p.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} transition={{ duration: 0.6, delay: 0.4 + i * 0.12 }}>
                <line x1={p.x} y1={p.y} x2={ex} y2={ay} stroke="#94A3B8" strokeWidth={0.8} />
                <g filter="url(#atlasShadow)">
                  <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={6} fill="#fff" stroke="#E2E8F0" strokeWidth={0.8} />
                </g>
                <text x={box.x + 9} y={box.y + 13} fontSize={10.5} fontWeight={700} fill="#0F172A">
                  {(p.city ?? (p.country ? regionName(p.country) : "")).slice(0, 18)}
                </text>
                <text x={box.x + 9} y={box.y + 24} fontSize={9} fill="#64748B">
                  {(p.country === "US" && p.region && US_STATES[p.region] ? US_STATES[p.region] : p.country ? regionName(p.country) : "").slice(0, 15)} · {p.count} {pickLang({ en: "online", fr: p.count > 1 ? "connectés" : "connecté" })}
                </text>
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* Quantrih, Brussels */}
        <g transform={`translate(${hub[0]} ${hub[1]}) scale(${1 / k})`}>
          <rect x={-4} y={-4} width={8} height={8} rx={1.5} fill="#0F172A" transform="rotate(45)" />
          <text x={9} y={-8} fontSize={10} fontWeight={700} fill="#0F172A" style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>Quantrih</text>
        </g>

        {/* state names while zoomed on North America: codes for all, full name for the visitors' states */}
        <AnimatePresence>
          {zoom?.id === "na" && base && (
            <motion.g key="states" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} transition={{ duration: 0.8, delay: 1.4 }}>
              {base.states.filter((st) => st.area > 4 && Number.isFinite(st.c[0])).map((st) => {
                const on = litStates.has(st.name);
                const code = STATE_CODE[st.name] ?? "";
                return (
                  <text key={st.name} x={st.c[0]} y={st.c[1]} textAnchor="middle" dominantBaseline="middle" fontSize={(on ? 11 : 8) / k} fontWeight={on ? 700 : 600} fill={on ? "#1D4ED8" : "#94A3B8"} style={on ? { paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 / k } : undefined}>
                    {on ? st.name : code}
                  </text>
                );
              })}
            </motion.g>
          )}
        </AnimatePresence>

        {/* region name while zoomed */}
        <AnimatePresence>
          {zoom && (
            <motion.text key={zoom.id} x={vb[0] + 14 / k} y={vb[1] + 26 / k} fontSize={14 / k} fontWeight={700} fill="#0F172A" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, delay: 1.2 }}>
              {tx(REGION_NAMES[zoom.id][1], REGION_NAMES[zoom.id][0])}
            </motion.text>
          )}
        </AnimatePresence>
      </motion.svg>

      <MarketHours fr={fr} />
    </div>
  );
}

/** [west, south, east, north] in degrees */
const REGIONS: { id: string; box: [number, number, number, number] }[] = [
  { id: "eu", box: [-11, 35, 30, 61] },
  { id: "na", box: [-126, 23, -64, 52] },
  { id: "af", box: [-20, -36, 52, 36] },
  { id: "as", box: [60, 5, 146, 50] },
  { id: "sa", box: [-82, -40, -34, 12] },
  { id: "oc", box: [110, -46, 180, -8] },
];
const REGION_NAMES: Record<string, [string, string]> = {
  eu: ["Europe", "Europe"],
  na: ["Amérique du Nord", "North America"],
  af: ["Afrique", "Africa"],
  as: ["Asie", "Asia"],
  sa: ["Amérique du Sud", "South America"],
  oc: ["Océanie", "Oceania"],
};

const STATE_CODE: Record<string, string> = Object.fromEntries(Object.entries(US_STATES).map(([code, name]) => [name, code]));
