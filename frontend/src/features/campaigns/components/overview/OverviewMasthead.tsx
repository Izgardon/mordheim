import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import CitySkyline from "./CitySkyline";

/**
 * The top of the overview over the city's skyline, from edge to edge of the page and fading into
 * its stone (William, 24 Dec 2026, picking the mock-up: "1. lets go"). The city burns while a
 * battle of the campaign's is being fought. A notice above it (archived, Raise your warband) keeps
 * its place.
 */
export default function OverviewMasthead({
  isMobile,
  burning = false,
  children,
}: {
  isMobile: boolean;
  burning?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative isolate flex flex-col",
        isMobile
          ? "-mx-3 gap-3 px-3 pt-[88px] [:first-child>&]:-mt-4"
          : "page-band gap-5 pt-[180px]"
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden [mask-image:linear-gradient(to_bottom,#000_60%,transparent)]",
          isMobile ? "h-[122px]" : "h-[232px]"
        )}
      >
        <CitySkyline burning={burning} />
      </div>
      {children}
    </div>
  );
}
