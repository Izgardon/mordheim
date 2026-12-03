import { useId, useMemo } from "react";

import { cn } from "@/lib/utils";

import { accoladeIcon } from "../accolade-icons";
import { FILTERS, METALS, RIBBONS, medalWear } from "../medal-art";
import type { AccoladeTheme, AccoladeTier } from "../types";

/** Where the medal hangs under its ribbon, in the drawing's units. */
const DROP = 36;

/**
 * One accolade's medal (William, 3 Dec 2026: "A, struck medals with ribbons, aged"), the one
 * drawing every page uses: a round struck medal whose metal gives the tier, its icon embossed with
 * a light edge, hung from a faded ribbon whose colour says what it is for. Aged by the shared
 * filters (`MedalDefs`) and by the wear its `seed` gives it (scratches, a rim worn bright, blood
 * on some), so the same medal always looks the same; ×N in the corner when earned more than once.
 */
export default function Medal({
  tier,
  theme,
  icon,
  seed,
  count = 1,
  className,
}: {
  tier: AccoladeTier;
  theme: AccoladeTheme;
  /** The registry's icon key. */
  icon: string;
  /** What its wear is drawn from: the accolade's code and its unit. */
  seed: string;
  count?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const metal = METALS[tier];
  const ribbon = RIBBONS[theme];
  const wear = useMemo(() => medalWear(seed), [seed]);
  const Icon = accoladeIcon(icon);
  return (
    <svg
      viewBox={`0 0 100 ${100 + DROP + 4}`}
      aria-hidden="true"
      focusable="false"
      className={cn("overflow-visible", className)}
    >
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.hi} />
          <stop offset=".5" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.lo} />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={metal.hi} />
          <stop offset=".5" stopColor={metal.mid} />
          <stop offset="1" stopColor={metal.lo} />
        </linearGradient>
      </defs>
      {/* the ribbon, faded, a pale stripe down its middle and a notch where it frays */}
      <g filter={`url(#${FILTERS.cloth})`}>
        <path d="M30 0 H70 L62 44 H38 Z" fill={ribbon.cloth} />
        <path d="M46 0 H54 L52.5 44 H47.5 Z" fill={ribbon.stripe} />
      </g>
      <path d="M30 0 H70 L69 4 H31 Z" fill="#000" opacity=".3" />
      <path d="M33 9 L36 7 L35 13 Z M66 20 L64 17 L63.5 24 Z" fill="#000" opacity=".25" />
      <g transform={`translate(0 ${DROP})`}>
        <g filter={`url(#${FILTERS.grime})`}>
          <g filter={tier === "bronze" ? `url(#${FILTERS.verdigris})` : undefined}>
            <circle cx="50" cy="52" r="46" fill={`url(#${id}a)`} />
            <circle
              cx="50"
              cy="52"
              r="38"
              fill={`url(#${id}b)`}
              stroke={metal.lo}
              strokeWidth="1.5"
            />
            <g opacity=".45">
              <Icon x={29.8} y={32} size={42} color={metal.hi} />
            </g>
            <Icon x={29} y={31} size={42} color={metal.deep} />
            <path
              d={wear.scratches}
              stroke={metal.wear}
              strokeWidth=".7"
              opacity=".55"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>
        <circle
          cx="50"
          cy="52"
          r="45"
          fill="none"
          stroke={metal.wear}
          strokeWidth="1.6"
          strokeDasharray="7 11 3 19 12 9"
          opacity=".55"
          transform={`rotate(${wear.rimTurn} 50 52)`}
        />
        {wear.blood ? (
          <>
            <g fill="#5e0d08" opacity=".92">
              <path d={wear.blood.splat} />
              {wear.blood.drops.map((drop, index) => (
                <circle key={index} cx={drop.cx} cy={drop.cy} r={drop.r} />
              ))}
            </g>
            {wear.blood.drip ? (
              <path
                d={wear.blood.drip}
                stroke="#4f0c08"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            ) : null}
            <path
              d={wear.blood.splat}
              fill="#8a1a12"
              opacity=".35"
              transform="translate(-.6 -.6)"
            />
          </>
        ) : null}
        {count > 1 ? (
          <g>
            <circle cx="86" cy="16" r="14" fill="var(--color-accent)" />
            <text
              x="86"
              y="21"
              textAnchor="middle"
              className="font-mono"
              fontWeight="700"
              fontSize="13"
              fill="var(--color-page)"
            >
              ×{count}
            </text>
          </g>
        ) : null}
      </g>
    </svg>
  );
}
