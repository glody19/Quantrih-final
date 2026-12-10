import { useEffect, useState } from "react";
import type { Feature, FeatureCollection, Geometry, MultiLineString } from "geojson";
import { ISO_NUMERIC } from "./isoNumeric";

/**
 * Country shapes for the home page maps (Natural Earth 110m, from world-atlas).
 * Loaded on demand so the first paint of the home page does not wait for them.
 */
export interface World {
  countries: Feature<Geometry, { name: string }>[];
  borders: MultiLineString;
  land: FeatureCollection | Feature;
}

let cache: Promise<World> | null = null;
export function loadWorld(): Promise<World> {
  if (!cache) {
    cache = (async () => {
      const [{ feature, mesh }, topo] = await Promise.all([
        import("topojson-client"),
        import("world-atlas/countries-110m.json").then((m: any) => m.default ?? m),
      ]);
      const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
      return {
        // no Antarctica: it takes a lot of room for no visitor
        countries: fc.features.filter((f) => String(f.id) !== "010"),
        borders: mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b) as unknown as MultiLineString,
        land: feature(topo, topo.objects.land) as any,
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
