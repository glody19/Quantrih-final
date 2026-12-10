import React from "react";
import { AnimatePresence, motion } from "motion/react";
import type { LiveState } from "./useLiveVisitors";

/** a number whose digits roll in from below when they change */
export function RollingNumber({ value }: { value: number }) {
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

/** Left column of every model: live badge, big counter, countries, "you are connected from". */
export function CounterPanel({ live, fr, dark = false }: { live: LiveState; fr: boolean; dark?: boolean }) {
  const { total, countries, regionName, myPlace } = live;
  const top = countries[0]?.[1] ?? 1;
  const ink = dark ? "text-white" : "text-text";
  const muted = dark ? "text-[#9FB4CF]" : "text-text-2";
  const bar = dark ? "linear-gradient(90deg,#22D3EE,#60A5FA)" : "#0F172A";

  return (
    <div className="relative">
      <div className={`inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.18em] ${ink}`}>
        <span className="relative flex h-2.5 w-2.5">
          <motion.span className="absolute inset-0 rounded-full bg-emerald-400" animate={{ scale: [1, 2.4], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }} />
          <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </span>
        {fr ? "En direct" : "Live"}
      </div>

      <div className={`mt-4 text-[84px] md:text-[104px] leading-none font-semibold tracking-tight ${ink}`} style={dark ? { textShadow: "0 0 32px rgba(34,211,238,0.35)" } : undefined}>
        <RollingNumber value={total} />
      </div>
      <p className={`mt-3 text-[16px] md:text-[18px] font-medium ${ink}`}>
        {fr
          ? `${total > 1 ? "visiteurs" : "visiteur"} sur quantrih.com en ce moment`
          : `${total > 1 ? "visitors" : "visitor"} on quantrih.com right now`}
      </p>
      <p className={`mt-1 text-[13px] ${muted}`}>
        {fr ? "Mis à jour en temps réel, toutes pages confondues." : "Updated in real time, across every page."}
      </p>

      {countries.length > 0 && (
        <div className="mt-8 max-w-sm">
          <div className={`text-[12px] font-semibold uppercase tracking-[0.14em] mb-3 ${muted}`}>{fr ? "Pays" : "Countries"}</div>
          <ul className="space-y-2.5">
            <AnimatePresence initial={false}>
              {countries.map(([code, n]) => (
                <motion.li key={code} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.4 }} className={`grid grid-cols-[1fr_auto] items-center gap-x-3 text-[14px] ${ink}`}>
                  <span className="truncate">{regionName(code)}</span>
                  <span className="tabular-nums font-semibold">{n}</span>
                  <span className={`col-span-2 h-[3px] rounded-full overflow-hidden ${dark ? "bg-white/10" : "bg-slate-100"}`}>
                    <motion.span className="block h-full rounded-full" style={{ background: bar }} initial={{ width: 0 }} animate={{ width: `${(n / top) * 100}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} />
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}

      {myPlace && (
        <p className={`mt-6 text-[13px] ${muted}`}>
          {fr ? "Vous êtes connecté depuis " : "You are connected from "}
          <span className={`${ink} font-semibold`}>{myPlace}</span>.
        </p>
      )}
    </div>
  );
}
