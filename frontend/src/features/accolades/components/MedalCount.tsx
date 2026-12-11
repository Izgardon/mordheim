import { useId } from "react";

import { cn } from "@/lib/utils";

import { METALS, RIBBONS } from "../medal-art";

/**
 * A collapsed card's medals as one (William, 11 Dec 2026: "just show a medal box on minimised card
 * that can be clicked to see them all as now. maybe just a generic medal with a number inside saying
 * how many they have"): a plain gold medal on a dark ribbon, the number of medals he holds struck in
 * its face. Shapes and gradients only, as every medal is.
 */
export default function MedalCount({ count, className }: { count: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const gold = METALS.gold;
  const ribbon = RIBBONS.endurance;
  return (
    <svg viewBox="0 0 40 56" aria-hidden="true" className={cn("block h-7 w-5", className)}>
      <defs>
        <radialGradient id={`${id}face`} cx="38%" cy="34%" r="70%">
          <stop offset="0" stopColor={gold.hi} />
          <stop offset=".55" stopColor={gold.mid} />
          <stop offset="1" stopColor={gold.lo} />
        </radialGradient>
      </defs>
      <path d="M11 0 H29 L26 24 H14 Z" fill={ribbon.cloth} />
      <path d="M18.5 0 H21.5 L21 24 H19 Z" fill={ribbon.stripe} opacity=".85" />
      <circle
        cx="20"
        cy="38"
        r="16"
        fill={`url(#${id}face)`}
        stroke={gold.deep}
        strokeWidth="1.6"
      />
      <circle cx="20" cy="38" r="12.2" fill="none" stroke={gold.lo} strokeWidth="1" opacity=".7" />
      <text
        x="20"
        y="38"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-body)"
        fontWeight="700"
        fontSize={count > 9 ? 13 : 16}
        fill={gold.deep}
      >
        {count}
      </text>
    </svg>
  );
}
