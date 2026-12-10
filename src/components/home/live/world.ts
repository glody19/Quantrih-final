import { useEffect, useState } from "react";
import type { Feature, FeatureCollection, Geometry, MultiLineString } from "geojson";
import { ISO_NUMERIC } from "./isoNumeric";

/**
 * Country shapes for the home page map: Natural Earth 50m (world-atlas) and US states (us-atlas),
 * simplified and stored in ./data (about 95 kB gzipped together).
 * Loaded on demand so the first paint of the home page does not wait for them.
 */
export interface World {
  countries: Feature<Geometry, { name: string }>[];
  borders: MultiLineString;
  /** the 50 US states and DC, with their inner borders */
  states: Feature<Geometry, { name: string }>[];
  stateBorders: MultiLineString;
}

let cache: Promise<World> | null = null;
export function loadWorld(): Promise<World> {
  if (!cache) {
    cache = (async () => {
      const [{ feature, mesh }, topo, us] = await Promise.all([
        import("topojson-client"),
        import("./data/countries.json").then((m: any) => m.default ?? m),
        import("./data/us-states.json").then((m: any) => m.default ?? m),
      ]);
      const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
      const st = feature(us, us.objects.states) as unknown as FeatureCollection<Geometry, { name: string }>;
      return {
        // no Antarctica: it takes a lot of room for no visitor
        countries: fc.features.filter((f) => String(f.id) !== "010"),
        borders: mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b) as unknown as MultiLineString,
        states: st.features,
        stateBorders: mesh(us, us.objects.states, (a: any, b: any) => a !== b) as unknown as MultiLineString,
      };
    })();
  }
  return cache;
}

export function useWorld(): World | null {
  const [w, setW] = useState<World | null>(null);
  useEffect(() => { let on = true; loadWorld().then((x) => on && setW(x)); return () => { on = false; }; }, []);
  return w;
}

/** world-atlas ids (ISO numeric, 3 digits) of the countries that have a visitor right now */
export function visitorCountryIds(codes: (string | null)[]): Set<string> {
  const out = new Set<string>();
  for (const c of codes) {
    const n = c ? ISO_NUMERIC[c] : undefined;
    if (n) out.add(n.padStart(3, "0"));
  }
  return out;
}

/** US state postal codes (as sent by Vercel) to the names used in us-atlas */
export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
