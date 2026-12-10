import React from "react";
import { useLiveVisitors } from "./useLiveVisitors";
import { WelcomePanel } from "./WelcomePanel";
import { AtlasMap } from "./AtlasMap";
import { CandleBackdrop } from "./CandleBackdrop";

/**
 * Home page section on white: thanks and the month's real figures on the left, the detailed world map
 * of the visitors connected right now on the right, the five main exchanges' hours scrolling below it.
 * Faint green and red candles scroll behind.
 */
export function LiveVisitorsSection({ fr, onGoPage }: { fr: boolean; onGoPage: (id: string) => void }) {
  const live = useLiveVisitors(fr);
  const props = { visitors: live.all, fr, regionName: live.regionName };

  return (
    <section className="relative w-full overflow-hidden py-16 lg:py-20 bg-white">
      <CandleBackdrop dark={false} colored opacity={0.45} />
      <div className="relative max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-12 grid lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.75fr)] gap-10 lg:gap-14 items-center">
        <WelcomePanel fr={fr} myPlace={live.myPlace} liveCountries={live.countries} regionName={live.regionName} onUpcoming={() => onGoPage("pricing")} />
        <AtlasMap {...props} />
      </div>
    </section>
  );
}
