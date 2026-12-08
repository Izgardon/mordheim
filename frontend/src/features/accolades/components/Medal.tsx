import { useId, useMemo } from "react";

import { cn } from "@/lib/utils";

import { accoladeIcon } from "../accolade-icons";
import { METALS, RIBBONS, VERDIGRIS, medalWear } from "../medal-art";
import type { AccoladeTheme, AccoladeTier } from "../types";

/** Where the medal hangs under its ribbon, in the drawing's units: a long ribbon for a card's drape. */
const DROPS = { short: 36, long: 64 } as const;

/**
 * One accolade's medal, the one drawing every page uses: a round struck medal whose metal gives the
 * tier, its icon embossed, hung from a ribbon whose colour says what it is for. Slightly weathered
 * (William, 4 Dec 2026: "clean", "just keep them slightly weathered"): a soft tarnish at the edge,
 * a rim worn bright in places, a touch of verdigris on bronze and now and then one faint scratch,
 * all from its `seed`, so the same medal always looks the same. Shapes and gradients only, so it
 * stays sharp at every size; ×N in the corner when earned more than once.
 */
export default function Medal({
  tier,
  theme,
  icon,
  seed,
  count = 1,
  ribbon: length = "short",
  className,
}: {
  tier: AccoladeTier;
  theme: AccoladeTheme;
  /** The registry's icon key. */
  icon: string;
  /** What its weathering is drawn from: the accolade's code and its unit. */
  seed: string;
  count?: number;
  /** How far it hangs: "long" for the medals a collapsed card drapes from its top edge. */
  ribbon?: keyof typeof DROPS;
  className?: string;
}) {
  const drop = DROPS[length];
  const end = drop + 10;
  const id = useId().replace(/:/g, "");
  const metal = METALS[tier];
  const ribbon = RIBBONS[theme];
  const wear = useMemo(() => medalWear(seed), [seed]);
  const Icon = accoladeIcon(icon);
  return (
    <svg
      viewBox={`0 0 100 ${100 + drop + 4}`}
      aria-hidden="true"
      focusable="false"
      className={cn("overflow-visible", className)}
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.hi} />
          <stop offset=".55" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.lo} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={metal.hi} />
          <stop offset=".6" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.lo} />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".3" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".65" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <radialGradient id={`${id}t`} cx="50" cy="52" r="46" gradientUnits="userSpaceOnUse">
          <stop offset=".62" stopColor={metal.deep} stopOpacity="0" />
          <stop offset="1" stopColor={metal.deep} stopOpacity=".38" />
        </radialGradient>
        <radialGradient
          id={`${id}s`}
          cx={wear.shine.x}
          cy={wear.shine.y}
          r="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor={metal.wear} stopOpacity=".45" />
          <stop offset="1" stopColor={metal.wear} stopOpacity="0" />
        </radialGradient>
        {tier === "bronze" ? (
          <radialGradient
            id={`${id}v`}
            cx={wear.tarnish.x}
            cy={wear.tarnish.y}
            r="20"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor={VERDIGRIS} stopOpacity=".3" />
            <stop offset="1" stopColor={VERDIGRIS} stopOpacity="0" />
          </radialGradient>
        ) : null}
      </defs>
      {/* the ribbon: its colour, a pale stripe down the middle, the light across its folds */}
      <path d={`M30 0 H70 L62 ${end} H38 Z`} fill={ribbon.cloth} />
      <path d={`M46 0 H54 L52.6 ${end} H47.4 Z`} fill={ribbon.stripe} opacity=".9" />
      <path d={`M30 0 H70 L62 ${end} H38 Z`} fill={`url(#${id}f)`} />
      <path d="M30 0 H70 L69.4 3 H30.6 Z" fill="#000" opacity=".22" />
      <g transform={`translate(0 ${drop})`}>
        {/* the ring it hangs from, behind the medal */}
        <ellipse
          cx="50"
          cy="6"
          rx="4.5"
          ry="3.5"
          fill="none"
          stroke={metal.mid}
          strokeWidth="2.4"
        />
        <circle cx="51.5" cy="54" r="45" fill="#000" opacity=".28" />
        <circle cx="50" cy="52" r="45" fill={`url(#${id}a)`} stroke={metal.lo} strokeWidth="1" />
        <circle cx="50" cy="52" r="36" fill={`url(#${id}b)`} stroke={metal.lo} strokeWidth="1.2" />
        <g opacity=".5">
          <Icon x={29.8} y={31.8} size={42} color={metal.hi} />
        </g>
        <Icon x={29} y={31} size={42} color={metal.deep} />
        <circle cx="50" cy="52" r="45" fill={`url(#${id}s)`} />
        <circle cx="50" cy="52" r="45" fill={`url(#${id}t)`} />
        {tier === "bronze" ? <circle cx="50" cy="52" r="44" fill={`url(#${id}v)`} /> : null}
        {wear.scratch ? (
          <path
            d={wear.scratch}
            stroke={metal.wear}
            strokeWidth=".6"
            opacity=".35"
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
        <circle
          cx="50"
          cy="52"
          r="43.5"
          fill="none"
          stroke={metal.wear}
          strokeWidth="1.4"
          strokeDasharray="22 40 14 60"
          strokeLinecap="round"
          opacity=".5"
          transform={`rotate(${wear.rimTurn} 50 52)`}
        />
        {count > 1 ? (
          // the count is the figures alone, ivory with a dark edge so it reads on any metal
          <text
            x="98"
            y="24"
            textAnchor="end"
            className="font-mono"
            fontWeight="700"
            fontSize="17"
            fill="var(--color-title)"
            stroke="var(--color-page)"
            strokeWidth="4"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            ×{count}
          </text>
        ) : null}
      </g>
    </svg>
  );
}
