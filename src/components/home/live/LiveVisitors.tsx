import React from "react";
import { useLiveVisitors } from "./useLiveVisitors";
import { CounterPanel } from "./CounterPanel";
import { GlobeCanvas } from "./GlobeCanvas";
import { FlatMap } from "./FlatMap";
import { CandleBackdrop } from "./CandleBackdrop";

/**
 * Home page section: how many people are on quantrih.com right now, and where.
 * Three looks:
 *  - "globe":   dark section, turning holographic globe with a ring of candlesticks
 *  - "network": dark section, globe under a mesh of lines, arcs to Brussels, candles rising behind
 *  - "light":   white section, dotted flat map, arcs to Brussels, faint candles behind
 */
export type LiveVariant = "globe" | "network" | "light";

const DARK_BG: React.CSSProperties = {
  background: "radial-gradient(ellipse 80% 90% at 68% 45%, #0E2A4F 0%, #071426 55%, #030A16 100%)",
};

export function LiveVisitorsSection({ fr, variant }: { fr: boolean; variant: LiveVariant }) {
  const live = useLiveVisitors(fr);
  const dark = variant !== "light";

  return (
    <section className="relative w-full overflow-hidden py-16 lg:py-20" style={dark ? DARK_BG : { background: "#fff" }}>
      {variant === "network" && <CandleBackdrop dark className="opacity-70" />}
      {variant === "light" && <CandleBackdrop dark={false} />}
      {variant === "globe" && (
        // faint grid like a trading screen
        <div className="absolute inset-0 pointer-events-none opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#7DD3FC 1px, transparent 1px), linear-gradient(90deg, #7DD3FC 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
      )}
      <div className="relative max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-12 grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)] gap-10 lg:gap-14 items-center">
        <CounterPanel live={live} fr={fr} dark={dark} />
        {variant === "light" ? (
          <FlatMap visitors={live.all} fr={fr} regionName={live.regionName} total={live.total} />
        ) : (
          <div className="mx-auto w-full max-w-[640px]">
            <GlobeCanvas visitors={live.all} mode={variant === "globe" ? "holo" : "network"} fr={fr} />
          </div>
        )}
      </div>
    </section>
  );
}
