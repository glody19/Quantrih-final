import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LAND_ROWS, MAP_LAT_BOTTOM, MAP_LAT_TOP, MAP_STEP } from "./worldLandMask";
import { MY_ID, myGeo, watchVisitors, type Visitor } from "../../services/livePresence";

/**
 * Home page: how many people are on quantrih.com right now, and where.
 * A dotted world map in grey; each visitor is a dark point with rings that keep pulsing.
 */

const CELL = 4; // px per 2° cell in the SVG
const COLS = 360 / MAP_STEP;
const ROWS = LAND_ROWS.length;
const W = COLS * CELL;
const H = ROWS * CELL;
const INK = "#0F172A";

/** every land cell of the mask, as SVG coordinates */
const LAND_DOTS: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  LAND_ROWS.forEach((hex, r) => {
    for (let i = 0; i < hex.length; i++) {
      const nib = parseInt(hex[i], 16);
      for (let b = 0; b < 4; b++) {
        if (nib & (8 >> b)) out.push({ x: (i * 4 + b) * CELL + CELL / 2, y: r * CELL + CELL / 2 });
      }
    }
  });
  return out;
})();

function project(lat: number, lng: number) {
  const x = ((lng + 180) / 360) * W;
  const y = ((MAP_LAT_TOP - lat) / (MAP_LAT_TOP - MAP_LAT_BOTTOM)) * H;
  return { x: Math.min(W - 2, Math.max(2, x)), y: Math.min(H - 2, Math.max(2, y)) };
}

/** a number whose digits roll in from below when they change */
function RollingNumber({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="inline-flex overflow-hidden tabular-nums" aria-live="polite" aria-label={String(value)}>
      {digits.map((d, i) => (
        <span key={digits.length - i} className="relative inline-block" aria-hidden>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={d}
              className="inline-block"
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={{ y: "-100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
            >
              {d}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/** one place on the map: a dot and two rings that keep expanding */
function Pulse({ x, y, count, mine, label, delay }: { x: number; y: number; count: number; mine: boolean; label: string; delay: number }) {
  const r = count > 1 ? 4.6 : 3.8;
  return (
    <motion.g initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} style={{ originX: `${x}px`, originY: `${y}px` }}>
      <title>{label}</title>
      {[0, 1].map((k) => (
        <motion.circle
          key={k}
          cx={x}
          cy={y}
          fill="none"
          stroke={INK}
          strokeWidth={1}
          initial={{ r, opacity: 0.55 }}
          animate={{ r: r + 26, opacity: 0 }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut", delay: delay + k * 1.2 }}
        />
      ))}
      <motion.circle
        cx={x}
        cy={y}
        r={r}
        fill={INK}
        animate={{ opacity: [1, 0.35, 1] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay }}
      />
      {mine && (
        <text x={x} y={y - 11} textAnchor="middle" fontSize={11} fontWeight={600} fill={INK} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}>
          {label}
        </text>
      )}
    </motion.g>
  );
}

export function LiveVisitors({ fr }: { fr: boolean }) {
  const [visitors, setVisitors] = useState<Visitor[] | null>(null);
  const [me, setMe] = useState<Visitor | null>(null);

  useEffect(() => {
    myGeo().then((g) => setMe({ id: MY_ID, ...g }));
    return watchVisitors(setVisitors);
  }, []);

  // this tab always counts, even before its first heartbeat reaches Firestore
  const all = useMemo(() => {
    const list = visitors ? [...visitors] : [];
    if (me && !list.some((v) => v.id === MY_ID)) list.push(me);
    return list;
  }, [visitors, me]);

  const regionName = useMemo(() => {
    try {
      const dn = new Intl.DisplayNames([fr ? "fr" : "en"], { type: "region" });
      return (code: string) => dn.of(code) ?? code;
    } catch {
      return (code: string) => code;
    }
  }, [fr]);

  // visitors in the same 2° cell share one point on the map
  const places = useMemo(() => {
    const m = new Map<string, { x: number; y: number; count: number; mine: boolean; cities: Set<string> }>();
    for (const v of all) {
      if (v.lat == null || v.lng == null) continue;
      const key = `${Math.round(v.lat / 2)}:${Math.round(v.lng / 2)}`;
      const p = m.get(key) ?? { ...project(v.lat, v.lng), count: 0, mine: false, cities: new Set<string>() };
      p.count++;
      if (v.id === MY_ID) p.mine = true;
      const where = [v.city, v.country ? regionName(v.country) : null].filter(Boolean).join(", ");
      if (where) p.cities.add(where);
      m.set(key, p);
    }
    return [...m.entries()].map(([key, p]) => ({ key, ...p }));
  }, [all, regionName]);

  // the land around each visitor lights up and blinks, like a region on a trading-floor screen
  const glow = useMemo(() => {
    const R = CELL * 3.2;
    return places.map((p) => ({
      key: p.key,
      dots: LAND_DOTS.filter((d) => (d.x - p.x) ** 2 + (d.y - p.y) ** 2 <= R * R),
    }));
  }, [places]);

  const countries = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of all) if (v.country) m.set(v.country, (m.get(v.country) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [all]);

  const total = all.length;
  const top = countries[0]?.[1] ?? 1;
  const myPlace = me && (me.city || me.country) ? [me.city, me.country ? regionName(me.country) : null].filter(Boolean).join(", ") : null;

  return (
    <div className="grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)] gap-10 lg:gap-14 items-center">
      {/* counter */}
      <div>
        <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-text">
          <span className="relative flex h-2.5 w-2.5">
            <motion.span className="absolute inset-0 rounded-full bg-emerald-500" animate={{ scale: [1, 2.4], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }} />
            <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          {fr ? "En direct" : "Live"}
        </div>

        <div className="mt-4 text-[84px] md:text-[104px] leading-none font-semibold tracking-tight text-text">
          <RollingNumber value={total} />
        </div>
        <p className="mt-3 text-[16px] md:text-[18px] text-text font-medium">
          {fr
            ? `${total > 1 ? "visiteurs" : "visiteur"} sur quantrih.com en ce moment`
            : `${total > 1 ? "visitors" : "visitor"} on quantrih.com right now`}
        </p>
        <p className="mt-1 text-[13px] text-text-2">
          {fr ? "Mis à jour en temps réel, toutes pages confondues." : "Updated in real time, across every page."}
        </p>

        {countries.length > 0 && (
          <div className="mt-8 max-w-sm">
            <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-text-2 mb-3">{fr ? "Pays" : "Countries"}</div>
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {countries.map(([code, n]) => (
                  <motion.li key={code} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.4 }} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-[14px] text-text">
                    <span className="truncate">{regionName(code)}</span>
                    <span className="tabular-nums font-semibold">{n}</span>
                    <span className="col-span-2 h-[3px] rounded-full bg-slate-100 overflow-hidden">
                      <motion.span className="block h-full rounded-full" style={{ background: INK }} initial={{ width: 0 }} animate={{ width: `${(n / top) * 100}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} />
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}

        {myPlace && (
          <p className="mt-6 text-[13px] text-text-2">
            {fr ? "Vous êtes connecté depuis " : "You are connected from "}
            <span className="text-text font-semibold">{myPlace}</span>.
          </p>
        )}
      </div>

      {/* map */}
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={fr ? `Carte des ${total} visiteurs en direct` : `Map of the ${total} live visitors`}>
          <g fill="#D3D9E1">
            {LAND_DOTS.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={1.25} />)}
          </g>
          <AnimatePresence>
            {glow.map((g, i) => (
              <motion.g
                key={g.key}
                fill={INK}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.15, 0.55, 0.15] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: (i % 5) * 0.35 }}
              >
                {g.dots.map((d, j) => <circle key={j} cx={d.x} cy={d.y} r={1.5} />)}
              </motion.g>
            ))}
          </AnimatePresence>
          <AnimatePresence>
            {places.map((p, i) => (
              <Pulse
                key={p.key}
                x={p.x}
                y={p.y}
                count={p.count}
                mine={p.mine}
                delay={(i % 5) * 0.35}
                label={p.mine ? (fr ? "Vous" : "You") : `${[...p.cities].join(" · ")}${p.count > 1 ? ` (${p.count})` : ""}`}
              />
            ))}
          </AnimatePresence>
        </svg>
      </div>
    </div>
  );
}
