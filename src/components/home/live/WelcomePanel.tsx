import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { watchMonthAnalyses, watchMonthVisits, type MonthVisits } from "../../../services/livePresence";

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

/** Count up smoothly to `value`. */
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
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
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <>{format(shown)}</>;
}

/** Left column of the live map section: thanks, the countries that use Quantrih most this month,
 *  the real figures of the month in large type, and a link to what is coming next. */
export function WelcomePanel({ fr, myPlace, liveCountries, regionName, onUpcoming }: {
  fr: boolean;
  myPlace: string | null;
  /** countries of the visitors connected now, used until the month's figures are available */
  liveCountries: [string, number][];
  regionName: (c: string) => string;
  onUpcoming: () => void;
}) {
  const [analyses, setAnalyses] = useState<number | null>(null);
  const [visits, setVisits] = useState<MonthVisits | null>(null);
  useEffect(() => watchMonthAnalyses(setAnalyses), []);
  useEffect(() => watchMonthVisits(setVisits), []);
  const nf = new Intl.NumberFormat(fr ? "fr-FR" : "en-US");
  const month = new Intl.DateTimeFormat(fr ? "fr-FR" : "en-US", { month: "long" }).format(new Date());

  const countries = (visits && visits.byCountry.length ? visits.byCountry : liveCountries).slice(0, 5);
  const top = countries[0]?.[1] ?? 1;
  const stats: { n: number; label: string }[] = [];
  if (visits && visits.total >= MIN_VISITS) stats.push({ n: visits.total, label: fr ? `visites en ${month}` : `visits in ${month}` });
  if (visits && visits.byCountry.length >= MIN_COUNTRIES) stats.push({ n: visits.byCountry.length, label: fr ? `pays en ${month}` : `countries in ${month}` });
  if (analyses != null && analyses >= MIN_ANALYSES) stats.push({ n: analyses, label: fr ? `analyses lancées en ${month}` : `analyses run in ${month}` });

  return (
    <div>
      <h3 className="text-[44px] md:text-[60px] leading-[1.02] font-semibold tracking-tight text-text">
        <Words text={fr ? "Ravi de vous voir." : "Glad to see you."} />
      </h3>

      <motion.p className="mt-5 text-[16px] md:text-[18px] leading-relaxed text-text font-medium max-w-md" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.5 }}>
        {myPlace
          ? (fr ? <>Merci pour votre visite depuis <span className="font-semibold">{myPlace}</span>, et merci pour votre fidélité.</> : <>Thank you for visiting from <span className="font-semibold">{myPlace}</span>, and for your loyalty.</>)
          : (fr ? "Merci pour votre visite et pour votre fidélité." : "Thank you for your visit and for your loyalty.")}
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
              <div className="text-[34px] md:text-[40px] leading-none font-semibold tracking-tight text-text tabular-nums"><CountUp value={s.n} format={(n) => nf.format(n)} /></div>
              <div className="mt-1.5 text-[12px] leading-snug text-text-2">{s.label}</div>
            </motion.div>
          ))}
        </div>
      )}

      <motion.button
        type="button"
        onClick={onUpcoming}
        className="mt-8 inline-flex items-center gap-2 text-[14px] font-semibold text-text group"
        initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 1.2 }}
      >
        <span className="border-b border-slate-300 group-hover:border-slate-900 transition-colors">{fr ? "Découvrez nos prochaines avancées" : "Discover what is coming next"}</span>
        <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
      </motion.button>
    </div>
  );
}
