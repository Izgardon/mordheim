import { useId, type CSSProperties } from "react";

import type { Point } from "./strike-geometry";
import type { StrikeTheme } from "./strike-plan";

/**
 * The attacks as they fly, our own drawings in the forge's colours (styles/motion.css moves them):
 * a blade's sweep with its ember edge, an arrow of brass and iron fletched in ember, and a bolt of
 * cold violet light with the ember at its heart. Each points along +x from its tip at the origin.
 */
function BladeSweep() {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width="56"
      height="68"
      viewBox="-46 -34 56 68"
      style={{ position: "absolute", left: -46, top: -34 }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--ember-deep)" stopOpacity="0" />
          <stop offset=".55" stopColor="var(--ember)" stopOpacity=".75" />
          <stop offset="1" stopColor="var(--ember-hi)" />
        </linearGradient>
      </defs>
      {[-12, 0, 12].map((y) => (
        <path
          key={y}
          d={`M-44 ${y} H${y === 0 ? -8 : -16}`}
          stroke={`url(#${id})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
      <path d="M-18 -32 Q12 0 -18 32 Q-2 0 -18 -32 Z" fill={`url(#${id})`} />
      <path
        d="M-17 -31 Q11 0 -17 31"
        fill="none"
        stroke="var(--color-title)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ArrowShape({ style }: { style?: CSSProperties }) {
  return (
    <svg width="76" height="18" viewBox="0 0 58 14" style={style}>
      <path d="M0 7 H10" stroke="var(--brass-hi)" strokeOpacity=".3" strokeWidth="1" />
      <path d="M8 7 H48" stroke="var(--brass-dim)" strokeWidth="2" strokeLinecap="round" />
      <path d="M46 2 L58 7 L46 12 L49 7 Z" fill="var(--color-kind-skill)" />
      <path d="M8 2 L17 7 L8 12 L11 7 Z" fill="var(--ember-deep)" />
      <path d="M13 3 L20 7 L13 11 L15 7 Z" fill="var(--ember)" />
    </svg>
  );
}

function ArcaneBolt() {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width="70"
      height="36"
      viewBox="-38 -13 50 26"
      style={{ position: "absolute", left: -53, top: -18 }}
    >
      <defs>
        <radialGradient id={`${id}c`}>
          <stop offset="0" stopColor="var(--strike-arcane-hi)" />
          <stop offset=".45" stopColor="var(--strike-arcane)" stopOpacity=".9" />
          <stop offset="1" stopColor="var(--strike-arcane-deep)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--strike-arcane)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--strike-arcane)" stopOpacity=".7" />
        </linearGradient>
      </defs>
      <path d="M-36 0 Q-14 -7 0 -6 A6 6 0 0 1 0 6 Q-14 7 -36 0 Z" fill={`url(#${id}t)`} />
      <circle r="11" fill={`url(#${id}c)`} />
      <circle r="3" fill="var(--ember-hi)" />
    </svg>
  );
}

const FLIGHT = {
  melee: <BladeSweep />,
  shooting: <ArrowShape style={{ position: "absolute", left: -76, top: -9 }} />,
  magic: <ArcaneBolt />,
};

/** The attack flying from `from` to `to`, turned along its way. */
export function StrikeFlight({
  theme,
  path,
}: {
  theme: Exclude<StrikeTheme, "other">;
  path: { from: Point; to: Point; angle: number };
}) {
  const style = {
    "--sx": `${path.from.x}px`,
    "--sy": `${path.from.y}px`,
    "--ex": `${path.to.x}px`,
    "--ey": `${path.to.y}px`,
    "--angle": `${path.angle}deg`,
  } as CSSProperties;
  return (
    <div data-strike-flight={theme} className="strike-piece strike-flight" style={style}>
      {FLIGHT[theme]}
    </div>
  );
}

const BURST_COLOUR: Record<StrikeTheme, string> = {
  melee: "var(--ember-hi)",
  shooting: "var(--brass-hi)",
  magic: "var(--strike-arcane)",
  other: "var(--color-kind-skill)",
};

/** A ring struck outward with its splinters: the hit on a chip, or a shot, a spell or a blow. */
export function Burst({ theme, size }: { theme: StrikeTheme; size: number }) {
  const colour = BURST_COLOUR[theme];
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" className="overflow-visible">
      <g className="strike-burst">
        {theme === "magic" ? (
          <circle r="30" fill="var(--strike-arcane-deep)" opacity=".45" />
        ) : null}
        <circle r="34" fill="none" stroke={colour} strokeWidth="4" />
        {rays.map((turn) => (
          <path
            key={turn}
            d="M40 0 H50"
            stroke={colour}
            strokeWidth="3"
            strokeLinecap="round"
            transform={`rotate(${turn + (theme === "magic" ? 22 : 0)})`}
          />
        ))}
        {theme === "magic" ? <circle r="7" fill="var(--ember-hi)" /> : null}
      </g>
    </svg>
  );
}

/** A blade's cut across the card: a dark gash with its ember edge, drawn as the blow lands. */
export function SlashCut() {
  const cut = "M4 86 Q 48 46 96 10";
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0"
    >
      <path
        d={cut}
        pathLength={1}
        className="strike-cut"
        fill="none"
        stroke="var(--strike-cut)"
        strokeWidth="9"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={cut}
        pathLength={1}
        className="strike-cut"
        transform="translate(0 -2)"
        fill="none"
        stroke="var(--ember-hi)"
        strokeWidth="2.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
