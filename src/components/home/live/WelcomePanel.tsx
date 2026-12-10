import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { watchMonthAnalyses } from "../../../services/livePresence";

/** Below this, the monthly figure is not shown yet (early in the month it would look odd). */
const SHOW_FROM = 100;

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

/** Left column of the live map section: welcome, thanks, and the real number of analyses this month. */
export function WelcomePanel({ fr, myPlace }: { fr: boolean; myPlace: string | null }) {
  const [analyses, setAnalyses] = useState<number | null>(null);
  useEffect(() => watchMonthAnalyses(setAnalyses), []);
  const nf = new Intl.NumberFormat(fr ? "fr-FR" : "en-US");
  const month = new Intl.DateTimeFormat(fr ? "fr-FR" : "en-US", { month: "long" }).format(new Date());

  return (
    <div>
      <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-text">
        <span className="relative flex h-2.5 w-2.5">
          <motion.span className="absolute inset-0 rounded-full bg-emerald-500" animate={{ scale: [1, 2.4], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }} />
          <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        {fr ? "Bienvenue sur Quantrih" : "Welcome to Quantrih"}
      </div>

      <h3 className="mt-5 text-[44px] md:text-[60px] leading-[1.02] font-semibold tracking-tight text-text">
        <Words text={fr ? "Ravi de vous voir." : "Glad to see you."} />
      </h3>

      <motion.p className="mt-5 text-[16px] md:text-[18px] leading-relaxed text-text font-medium max-w-md" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.5 }}>
        {myPlace
          ? (fr ? <>Merci de votre visite depuis <span className="font-semibold">{myPlace}</span>.</> : <>Thank you for visiting from <span className="font-semibold">{myPlace}</span>.</>)
          : (fr ? "Merci de votre visite." : "Thank you for your visit.")}
      </motion.p>
      <motion.p className="mt-2 text-[14px] leading-relaxed text-text-2 max-w-md" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 0.8 }}>
        {fr
          ? "Chaque point bleu sur la carte est un investisseur connecté à la plateforme en ce moment."
          : "Every blue point on the map is an investor using the platform right now."}
      </motion.p>

      {analyses != null && analyses >= SHOW_FROM && (
        <motion.div className="mt-8 pt-6 border-t border-slate-200 max-w-md" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: 1 }}>
          <div className="text-[38px] font-semibold tracking-tight text-text tabular-nums"><CountUp value={analyses} format={(n) => nf.format(n)} /></div>
          <div className="text-[13px] text-text-2">
            {fr ? `analyses lancées en ${month} : backtests, Monte Carlo, optimisations` : `analyses run in ${month}: backtests, Monte Carlo, optimisations`}
          </div>
        </motion.div>
      )}
    </div>
  );
}
