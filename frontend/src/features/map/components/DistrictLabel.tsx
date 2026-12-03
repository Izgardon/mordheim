import "@fontsource/grenze-gotisch/latin-600.css";

import { memo } from "react";

import { cn } from "@/lib/utils";

import { bannerPath } from "../brush-banner";

/** A small skull, drawn for the map: the gates' mark. */
function Skull() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" className="h-[11px] w-[11px] shrink-0">
      <path
        d="M5 .6C2.4.6.9 2.3.9 4.4c0 1.3.6 2.2 1.5 2.7v1.6c0 .4.3.7.7.7h3.8c.4 0 .7-.3.7-.7V7.1c.9-.5 1.5-1.4 1.5-2.7C9.1 2.3 7.6.6 5 .6Z"
        fill="#efe2c2"
      />
      <circle cx="3.3" cy="4.6" r="1.1" fill="#140c07" />
      <circle cx="6.7" cy="4.6" r="1.1" fill="#140c07" />
      <path
        d="M5 5.8 4.4 7h1.2ZM3.9 8.2v1.2M5 8.2v1.2M6.1 8.2v1.2"
        stroke="#140c07"
        strokeWidth=".5"
      />
    </svg>
  );
}

/**
 * A district's name on a ragged black brush-stroke banner, lettered in blackletter (William,
 * 3 Dec 2026), a gate's with a small skull before it. Each banner is the district's own stroke.
 */
function DistrictLabel({ id, name, selected }: { id: number; name: string; selected: boolean }) {
  return (
    <span className="relative isolate flex items-center gap-1 whitespace-nowrap px-2.5 py-[2px] font-['Grenze_Gotisch',serif] text-[14px] font-semibold leading-tight text-[#efe2c2]">
      <svg
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 -z-10 h-full w-full overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
      >
        <path
          d={bannerPath(id)}
          fill="#140c07"
          fillOpacity={0.93}
          vectorEffect="non-scaling-stroke"
          className={cn(selected ? "stroke-accent" : "stroke-none")}
          strokeWidth={1.5}
        />
      </svg>
      {name.endsWith(" Gate") ? <Skull /> : null}
      {name}
    </span>
  );
}

export default memo(DistrictLabel);
