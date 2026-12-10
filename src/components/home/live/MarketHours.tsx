import React, { useEffect, useMemo, useState } from "react";

import { tx, pickLang } from "../../../i18n";
/**
 * Scrolling strip under the map: the five main stock exchanges, their regular session in UTC
 * for today (daylight saving included) and whether they are open right now.
 * Lunch breaks (Tokyo, Hong Kong) are not shown: the session runs from the open to the close.
 */
const MARKETS = [
  { city: { fr: "New York", en: "New York" }, ex: "NYSE", tz: "America/New_York", open: "09:30", close: "16:00" },
  { city: { fr: "Londres", en: "London" }, ex: "LSE", tz: "Europe/London", open: "08:00", close: "16:30" },
  { city: { fr: "Paris", en: "Paris" }, ex: "Euronext", tz: "Europe/Paris", open: "09:00", close: "17:30" },
  { city: { fr: "Tokyo", en: "Tokyo" }, ex: "TSE", tz: "Asia/Tokyo", open: "09:00", close: "15:30" },
  { city: { fr: "Hong Kong", en: "Hong Kong" }, ex: "HKEX", tz: "Asia/Hong_Kong", open: "09:30", close: "16:00" },
];

/** minutes to add to local time in `tz` to get UTC, at instant `d` */
function offsetMinutes(tz: string, d: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((Math.floor(d.getTime() / 60000) * 60000 - asUtc) / 60000);
}
const toMin = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
const fmt = (min: number) => { const m = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

function status(tz: string, open: string, close: string, now: Date) {
  const off = offsetMinutes(tz, now);
  const local = new Date(now.getTime() - off * 60000);
  const wd = local.getUTCDay();
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes();
  const isOpen = wd >= 1 && wd <= 5 && mins >= toMin(open) && mins < toMin(close);
  return { isOpen, utcOpen: fmt(toMin(open) + off), utcClose: fmt(toMin(close) + off) };
}

export function MarketHours({ fr }: { fr: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(id); }, []);

  const items = useMemo(() => MARKETS.map((m) => ({ ...m, ...status(m.tz, m.open, m.close, now) })), [now]);

  const row = (
    <div className="flex shrink-0 items-center gap-10 pr-10">
      <span className="text-[12px] font-semibold text-text tabular-nums">UTC {fmt(now.getUTCHours() * 60 + now.getUTCMinutes())}</span>
      {items.map((m) => (
        <span key={m.ex} className="inline-flex items-center gap-2 text-[12px] whitespace-nowrap">
          <span className={`h-1.5 w-1.5 rounded-full ${m.isOpen ? "bg-emerald-500" : "bg-slate-300"}`} />
          <span className="font-semibold text-text">{pickLang({ en: m.city.en, fr: m.city.fr })}</span>
          <span className="text-text-2">{m.ex}</span>
          <span className="tabular-nums text-text">{m.utcOpen} - {m.utcClose} UTC</span>
          <span className={m.isOpen ? "text-emerald-600 font-semibold" : "text-text-2"}>{m.isOpen ? (tx("Open", "Ouvert")) : (tx("Closed", "Fermé"))}</span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="relative mt-4 overflow-hidden border-y border-slate-100 py-2.5 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="flex w-max animate-[qhTicker_40s_linear_infinite] motion-reduce:animate-none">
        {row}
        {row}
      </div>
      <style>{`@keyframes qhTicker { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>
    </div>
  );
}
