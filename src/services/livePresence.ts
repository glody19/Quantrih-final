import { collection, doc, increment, limit, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";

/**
 * Live visitors: every open tab of quantrih.com keeps one anonymous Firestore document
 * (presence/<random id>) fresh every 30 s; the home page listens to the documents seen in the last 75 s.
 * Nothing is stored on the device and nothing personal in Firestore: the country, the city and a position rounded to about 10 km.
 */

export interface Visitor {
  id: string;
  country: string | null;
  /** subdivision code (US state, Canadian province...), when known */
  region?: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
}

interface Geo { country: string | null; region?: string | null; city: string | null; lat: number | null; lng: number | null }

const HEARTBEAT_MS = 30_000;
/** a visitor counts as present for this long after their last heartbeat (two missed beats + margin) */
export const PRESENCE_WINDOW_MS = 75_000;

/** Random id kept in memory only: nothing is written on the device, one id per open tab. */
function visitorId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
}

let geoPromise: Promise<Geo> | null = null;
export function myGeo(): Promise<Geo> {
  if (!geoPromise) {
    geoPromise = (async () => {
      try {
        const r = await fetch("/api/geo");
        return (await r.json()) as Geo;
      } catch {
        return { country: null, region: null, city: null, lat: null, lng: null };
      }
    })();
  }
  return geoPromise;
}

export const MY_ID = typeof window !== "undefined" ? visitorId() : "";

/**
 * Only real visits on the live site are counted. A local dev server, a Vercel preview or an automated
 * browser (screenshots, tests) shares the same Firestore database: on 10 Dec. 2026, 159 page loads from such
 * a session were counted in 8 minutes, without a country. They must not inflate the public figures.
 */
export const COUNTS_HERE =
  typeof window !== "undefined" &&
  /^(www\.)?quantrih\.com$/.test(window.location.hostname) &&
  !(navigator as any).webdriver;

/** Starts the heartbeat for this tab. Returns a stop function. */
export function startPresence(): () => void {
  if (!COUNTS_HERE) return () => {};
  let stopped = false;
  let timer: number | undefined;

  const beat = async () => {
    if (stopped || document.visibilityState === "hidden") return;
    const g = await myGeo();
    try {
      await setDoc(doc(db, "presence", MY_ID), {
        country: g.country ?? null,
        region: g.region ?? null,
        city: g.city ?? null,
        lat: g.lat ?? null,
        lng: g.lng ?? null,
        lastSeen: serverTimestamp(),
      });
    } catch {
      // rules not published yet, offline, or blocked: the site works the same without it
    }
  };

  const onVisible = () => { if (document.visibilityState === "visible") beat(); };
  beat();
  timer = window.setInterval(beat, HEARTBEAT_MS);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

/**
 * Listens to the visitors present right now. `onChange` receives the list, or `null` while
 * Firestore refuses the query (rules not published yet), so the caller can fall back.
 */
export function watchVisitors(onChange: (visitors: Visitor[] | null) => void): () => void {
  let unsub: (() => void) | null = null;
  let latest: { v: Visitor; seen: number }[] = [];

  const emit = () => {
    const cutoff = Date.now() - PRESENCE_WINDOW_MS;
    onChange(latest.filter((x) => x.seen >= cutoff).map((x) => x.v));
  };

  const subscribe = () => {
    unsub?.();
    const since = Timestamp.fromMillis(Date.now() - PRESENCE_WINDOW_MS);
    const q = query(collection(db, "presence"), where("lastSeen", ">", since), limit(500));
    unsub = onSnapshot(
      q,
      (snap) => {
        latest = snap.docs.map((d) => {
          const data = d.data({ serverTimestamps: "estimate" }) as any;
          const seen = data.lastSeen?.toMillis?.() ?? Date.now();
          return {
            seen,
            v: { id: d.id, country: data.country ?? null, region: data.region ?? null, city: data.city ?? null, lat: data.lat ?? null, lng: data.lng ?? null },
          };
        });
        emit();
      },
      () => onChange(null),
    );
  };

  subscribe();
  // drop visitors who left (their last heartbeat ages out) and renew the query window
  const tick = window.setInterval(emit, 10_000);
  const renew = window.setInterval(subscribe, 5 * 60_000);
  return () => {
    unsub?.();
    window.clearInterval(tick);
    window.clearInterval(renew);
  };
}

/** Firestore document of the current month's analyses, e.g. stats/analyses-2026-12 */
function monthDoc() {
  return doc(db, "stats", `analyses-${monthKey()}`);
}

/** One analysis run (backtest, Monte Carlo, optimisation...): adds 1 to this month's total. */
export async function countAnalysis(): Promise<void> {
  if (!COUNTS_HERE) return;
  const ref = monthDoc();
  try {
    await updateDoc(ref, { total: increment(1) });
  } catch {
    try { await setDoc(ref, { total: 1 }); } catch { /* rules refuse or offline: nothing to do */ }
  }
}

/** Real number of analyses run this month, live; `null` while unknown. */
export function watchMonthAnalyses(onChange: (n: number | null) => void): () => void {
  return onSnapshot(
    monthDoc(),
    (snap) => { const n = snap.data()?.total; onChange(typeof n === "number" ? n : 0); },
    () => onChange(null),
  );
}

/** "2026-12": the month the counters belong to (UTC) */
export function monthKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Counts this visit once per page load, per country: stats/v-2026-12-BE { total, month, country }.
 * Real monthly visits and countries are read back by watchMonthVisits.
 */
let visitCounted = false;
export async function countVisit(): Promise<void> {
  if (visitCounted || !COUNTS_HERE) return;
  visitCounted = true;
  const g = await myGeo();
  const month = monthKey();
  const country = g.country && /^[A-Z]{2}$/.test(g.country) ? g.country : "XX";
  const ref = doc(db, "stats", `v-${month}-${country}`);
  try {
    await updateDoc(ref, { total: increment(1) });
  } catch {
    try { await setDoc(ref, { total: 1, month, country }); } catch { /* rules refuse or offline */ }
  }
}

export interface MonthVisits { total: number; byCountry: [string, number][] }

/**
 * Real visits this month, by country (most first), live. `null` while unknown or refused.
 * Visits without a country (stats/v-…-XX) are left out of the total: on Vercel every real visitor
 * gets a country, so these come from test sessions (see COUNTS_HERE).
 */
export function watchMonthVisits(onChange: (v: MonthVisits | null) => void): () => void {
  const q = query(collection(db, "stats"), where("month", "==", monthKey()), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      let total = 0;
      const by: [string, number][] = [];
      snap.forEach((d) => {
        const x = d.data() as any;
        const n = typeof x.total === "number" ? x.total : 0;
        if (!x.country || x.country === "XX") return;
        total += n;
        by.push([x.country, n]);
      });
      by.sort((a, b) => b[1] - a[1]);
      onChange({ total, byCountry: by });
    },
    () => onChange(null),
  );
}
