import type { ReactNode } from "react";

import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

import CitySkyline from "./CitySkyline";

/**
 * The top of a page over the city's skyline, from edge to edge and fading into its stone (William,
 * 24 Dec 2026, picking the mock-up: "1. lets go"); on the web the title stands in the city's
 * streets ("the title can live slightly more inside it"). A notice above it (archived, Raise your
 * warband) keeps its place. The pages' skeletons draw it at dusk; `CampaignMasthead` says when it
 * burns.
 */
export default function CityBackdrop({
  burning = false,
  className,
  children,
}: {
  burning?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  return (
    <div
      className={cn(
        "relative isolate flex flex-col",
        isMobile ? "-mx-3 px-3 pt-[88px] [:first-child>&]:-mt-4" : "page-band pt-[132px]",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,#000_60%,transparent)]",
          isMobile ? "h-[122px]" : "h-[232px]"
        )}
      >
        <CitySkyline burning={burning} />
        {/* a shadow behind the title, so its small brass line reads against the bright haze */}
        {isMobile ? null : (
          <span className="absolute inset-0 bg-[linear-gradient(to_right,rgba(12,10,8,0.78),rgba(12,10,8,0.55)_22%,transparent_55%)]" />
        )}
      </div>
      {children}
    </div>
  );
}
