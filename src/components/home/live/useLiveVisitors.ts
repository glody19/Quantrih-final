import { useEffect, useMemo, useState } from "react";
import { MY_ID, myGeo, watchVisitors, type Visitor } from "../../../services/livePresence";

/** Where the platform "lives" on the maps: arcs run from each visitor to this point (Brussels). */
export const HUB = { lat: 50.85, lng: 4.35 };

export interface LiveState {
  all: Visitor[];
  total: number;
  /** top 5 countries: [ISO code, visitors] */
  countries: [string, number][];
  regionName: (code: string) => string;
  /** "City, Country" of this tab, when known */
  myPlace: string | null;
}

export function useLiveVisitors(fr: boolean): LiveState {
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

  const countries = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of all) if (v.country) m.set(v.country, (m.get(v.country) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [all]);

  const myPlace = me && (me.city || me.country) ? [me.city, me.country ? regionName(me.country) : null].filter(Boolean).join(", ") : null;

  return { all, total: all.length, countries, regionName, myPlace };
}

export { MY_ID };
