import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { watchMonthAnalyses, watchMonthVisits, type MonthVisits } from "../../../services/livePresence";

import { tx, txf, intlLocale } from "../../../i18n";
/** Below these, a monthly figure is not shown yet (early in the month it would look odd). */
const MIN_VISITS = 100;
const MIN_ANALYSES = 100;
const MIN_COUNTRIES = 5;

function Words({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <span aria-label={text}>
      {text.split(" ").map((w, i) => (
        <React.Fragment key={i}>
          {i > 0 && " "}
          <motion.span aria-hidden className="inline-block" initial={{ opacity: 0, y: 28, filter: "blur(6px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: true }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: delay + i * 0.09 }}>
            {w}
          </motion.span>
        </React.Fragment>
      ))}
    </span>
  );
}

/**
 * A live figure: it counts up smoothly to `value`, and every time `value` rises
 * a small green "+n" floats up beside it, like a ticker.
 */
function LiveNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const [bumps, setBumps] = useState<{ id: number; n: number }[]>([]);
  const prev = useRef<number | null>(null);
  useEffect(() => {
    const from = shown;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const f = Math.min(1, (now - t0) / 1400);
      const e = 1 - Math.pow(1 - f, 3);
      setShown(Math.round(from + (value - from) * e));
      if (f < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    if (prev.current != null && value > prev.current) {
      const id = Date.now() + Math.random();
      const n = value - prev.current;
      setBumps((b) => [...b, { id, n }]);
      window.setTimeout(() => setBumps((b) => b.filter((x) => x.id !== id)), 1600);
    }
    prev.current = value;
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <span className="relative inline-block">
      {format(shown)}
      <AnimatePresence>
        {bumps.map((b) => (
          <motion.span key={b.id} className="absolute left-full top-0 ml-1 text-[14px] font-semibold text-emerald-600 whitespace-nowrap" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: -10 }} exit={{ opacity: 0, y: -22 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
            +{b.n}
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  );
}

/** Left column of the live map section: welcome and thanks, the countries that use Quantrih most this month,
 *  the real figures of the month in large type (live), and a link to the upcoming offers. */
export function WelcomePanel({ fr, liveCountries, regionName, onUpcoming }: {
  fr: boolean;
  /** countries of the visitors connected now, used until the month's figures are available */
  liveCountries: [string, number][];
  regionName: (c: string) => string;
  onUpcoming: () => void;
}) {
  const [analyses, setAnalyses] = useState<number | null>(null);
  const [visits, setVisits] = useState<MonthVisits | null>(null);
  useEffect(() => watchMonthAnalyses(setAnalyses), []);
  useEffect(() => watchMonthVisits(setVisits), []);
  const nf = new Intl.NumberFormat(intlLocale());
  const month = new Intl.DateTimeFormat(intlLocale(), { month: "long" }).format(new Date());

  const countries = (visits && visits.byCountry.length ? visits.byCountry : liveCountries).slice(0, 5);
  const top = countries[0]?.[1] ?? 1;
  const stats: { n: number; label: string }[] = [];
  if (visits && visits.total >= MIN_VISITS) stats.push({ n: visits.total, label: txf("visits in {0}", "visites en {0}", month) });
  if (visits && visits.byCountry.length >= MIN_COUNTRIES) stats.push({ n: visits.byCountry.length, label: txf("countries in {0}", "pays en {0}", month) });
  if (analyses != null && analyses >= MIN_ANALYSES) stats.push({ n: analyses, label: txf("analyses run in {0}", "analyses lancées en {0}", month) });

  return (
    <div>
      <h3 className="text-[40px] md:text-[52px] leading-[1.05] font-semibold tracking-tight text-text">
        <Words text={tx("Glad to see you using our tools.", "Ravi de vous voir utiliser nos outils.")} />
      </h3>

      <motion.p className="mt-4 text-[16px] md:text-[18px] text-text-2 font-medium" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.6 }}>
        {tx("Thank you for your loyalty.", "Merci pour votre fidélité.")}
      </motion.p>

      {countries.length > 0 && (
        <ul className="mt-7 max-w-md space-y-2.5">
          <AnimatePresence initial={false}>
            {countries.map(([code, n], i) => (
              <motion.li key={code} layout initial={{ opacity: 0, x: -14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} exit={{ opacity: 0 }} transition={{ duration: 0.6, delay: 0.7 + i * 0.08, ease: [0.16, 1, 0.3, 1] }} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-2 text-[14px] text-text">
                <span className="text-[12px] text-text-2 tabular-nums">{i + 1}</span>
                <span className="truncate font-medium">{regionName(code)}</span>
                <span className="tabular-nums font-semibold">{nf.format(n)}</span>
                <span />
                <span className="col-span-2 h-[3px] rounded-full bg-slate-100 overflow-hidden">
                  <motion.span className="block h-full rounded-full bg-[#2563EB]" initial={{ width: 0 }} whileInView={{ width: `${(n / top) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.1, delay: 0.9 + i * 0.08, ease: [0.16, 1, 0.3, 1] }} />
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {stats.length > 0 && (
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 max-w-md">
          {stats.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 1 + i * 0.12 }}>
              <div className="text-[34px] md:text-[40px] leading-none font-semibold tracking-tight text-text tabular-nums"><LiveNumber value={s.n} format={(n) => nf.format(n)} /></div>
              <div className="mt-1.5 text-[12px] leading-snug text-text-2">{s.label}</div>
            </motion.div>
          ))}
        </div>
      )}

      <motion.button
        type="button"
        onClick={onUpcoming}
        className="group mt-9 block text-left"
        initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 1.2, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* a light sweeps across the words, and the underline draws itself */}
        <span
          className="text-[26px] md:text-[32px] leading-tight font-semibold tracking-tight bg-clip-text text-transparent animate-[qhSheen_4.5s_ease-in-out_infinite] motion-reduce:animate-none"
          style={{ backgroundImage: "linear-gradient(100deg, #0F172A 0%, #0F172A 40%, #2563EB 50%, #0F172A 60%, #0F172A 100%)", backgroundSize: "250% 100%" }}
        >
          {tx("Discover our upcoming offers", "Découvrez nos prochaines offres")}
        </span>
        <motion.span className="mt-1.5 block h-[2px] rounded-full bg-slate-900 origin-left" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1, delay: 1.6, ease: [0.65, 0, 0.35, 1] }} />
        <style>{`@keyframes qhSheen { 0% { background-position: 100% 0 } 60%, 100% { background-position: 0% 0 } }`}</style>
      </motion.button>
    </div>
  );
}
