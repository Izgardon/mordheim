import { useId } from "react";

import { cn } from "@/lib/utils";

import { METALS, RIBBONS } from "../medal-art";

/**
 * A collapsed card's medals as one (William, 11 Dec 2026: "just show a medal box on minimised card
 * that can be clicked to see them all as now. maybe just a generic medal with a number inside saying
 * how many they have"): a plain gold medal on a dark ribbon, the number of medals he holds struck in
 * its face, large enough to read at a glance (William, 11 Dec 2026: "can we make the medal count
 * number a bit bigger"). Shapes and gradients only, as every medal is.
 */
export default function MedalCount({ count, className }: { count: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const gold = METALS.gold;
  const ribbon = RIBBONS.endurance;
  return (
    <svg viewBox="0 0 40 50" aria-hidden="true" className={cn("block h-7 w-[22px]", className)}>
      <defs>
        <radialGradient id={`${id}face`} cx="38%" cy="34%" r="70%">
          <stop offset="0" stopColor={gold.hi} />
          <stop offset=".55" stopColor={gold.mid} />
          <stop offset="1" stopColor={gold.lo} />
        </radialGradient>
      </defs>
      <path d="M12 0 H28 L25.5 16 H14.5 Z" fill={ribbon.cloth} />
      <path d="M18.6 0 H21.4 L21 16 H19 Z" fill={ribbon.stripe} opacity=".85" />
      <circle
        cx="20"
        cy="31.5"
        r="17.3"
        fill={`url(#${id}face)`}
        stroke={gold.deep}
        strokeWidth="1.6"
      />
      <circle
        cx="20"
        cy="31.5"
        r="15.2"
        fill="none"
        stroke={gold.lo}
        strokeWidth=".8"
        opacity=".5"
      />
      <text
        x="20"
        y="32"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-body)"
        fontWeight="700"
        fontSize={count > 9 ? 19 : 25}
        fill={gold.deep}
      >
        {count}
      </text>
    </svg>
  );
}
