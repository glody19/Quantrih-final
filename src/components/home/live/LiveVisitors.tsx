import React from "react";
import { useLiveVisitors } from "./useLiveVisitors";
import { WelcomePanel } from "./WelcomePanel";
import { AtlasMap } from "./AtlasMap";
import { CandleBackdrop } from "./CandleBackdrop";

/**
 * Home page section on white: a welcome note on the left, and on the right the detailed world map
 * of the visitors connected right now. Faint green and red candles scroll behind.
 */
export function LiveVisitorsSection({ fr }: { fr: boolean }) {
  const live = useLiveVisitors(fr);
  const props = { visitors: live.all, fr, regionName: live.regionName };

  return (
    <section className="relative w-full overflow-hidden py-16 lg:py-20 bg-white">
      <CandleBackdrop dark={false} colored opacity={0.45} />
      <div className="relative max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-12 grid lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.75fr)] gap-10 lg:gap-14 items-center">
        <WelcomePanel fr={fr} myPlace={live.myPlace} />
        <AtlasMap {...props} />
      </div>
    </section>
  );
}
