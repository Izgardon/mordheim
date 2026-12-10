import { useId, type CSSProperties } from "react";

import type { Flight } from "./strike-scene";
import type { StrikeTheme } from "./strike-plan";

/**
 * The attacks as they fly, our own drawings in the forge's colours (styles/motion.css moves
 * them): a broad blade's sweep with its bright edge and the ember smear it drags, a brass-headed
 * arrow fletched in ember with a fading streak behind, and a bolt of cold violet light with the
 * ember at its heart and its glow trailing. Each points along +x from its tip at the origin.
 */
const svgAt = (left: number, top: number): CSSProperties => ({ position: "absolute", left, top });

function BladeSweep() {
  const id = useId().replace(/:/g, "");
  // the arc the edge cuts, and the same arc further back for each trail of its smear
  const arc = (back: number, reach: number) =>
    `M${-22 - back} ${-reach} Q${16 - back * 1.4} 0 ${-22 - back} ${reach}`;
  return (
    <svg width="170" height="120" viewBox="-150 -60 170 120" style={svgAt(-150, -60)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--ember-deep)" />
          <stop offset=".55" stopColor="var(--ember)" />
          <stop offset="1" stopColor="var(--ember-hi)" />
        </linearGradient>
      </defs>
      {/* the smear: the blade's arc left behind it, fainter and shorter the further back */}
      {[
        [16, 46, 7, 0.5],
        [34, 40, 5, 0.32],
        [54, 32, 4, 0.2],
        [78, 22, 3, 0.1],
      ].map(([back, reach, width, opacity]) => (
        <path
          key={back}
          d={arc(back, reach)}
          fill="none"
          stroke="var(--ember)"
          strokeOpacity={opacity}
          strokeWidth={width}
          strokeLinecap="round"
        />
      ))}
      {/* the crescent and its bright edge */}
      <path d="M-22 -54 Q18 0 -22 54 Q-2 0 -22 -54 Z" fill={`url(#${id})`} />
      <path
        d={arc(0, 52)}
        fill="none"
        stroke="var(--color-title)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** An arrow, its tip at the right: shaft, brass head, ember fletching, and a nock. */
export function ArrowShape({ streak = false }: { streak?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width="247" height="29" viewBox="-180 -11 190 22" style={svgAt(-234, -14)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--brass-hi)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--brass-hi)" stopOpacity=".55" />
        </linearGradient>
      </defs>
      {streak ? <path d="M-178 0 H-82" stroke={`url(#${id})`} strokeWidth="2" /> : null}
      <path d="M-80 0 H-6" stroke="var(--brass-dim)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M-14 -6 L8 0 L-14 6 L-9 0 Z" fill="var(--color-kind-skill)" />
      <path d="M-14 -6 L8 0 L-9 0 Z" fill="var(--color-title)" fillOpacity=".5" />
      <path d="M-80 -8 L-62 0 L-80 8 L-74 0 Z" fill="var(--ember-deep)" />
      <path d="M-72 -7 L-55 0 L-72 7 L-67 0 Z" fill="var(--ember)" />
      <path d="M-82 -2 H-78 V2 H-82 Z" fill="var(--brass-hi)" />
    </svg>
  );
}

function ArcaneBolt() {
  const id = useId().replace(/:/g, "");
  return (
    <svg width="170" height="56" viewBox="-150 -28 170 56" style={svgAt(-150, -28)}>
      <defs>
        <radialGradient id={`${id}c`}>
          <stop offset="0" stopColor="var(--strike-arcane-hi)" />
          <stop offset=".4" stopColor="var(--strike-arcane)" stopOpacity=".9" />
          <stop offset="1" stopColor="var(--strike-arcane-deep)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--strike-arcane-deep)" stopOpacity="0" />
          <stop offset=".6" stopColor="var(--strike-arcane)" stopOpacity=".45" />
          <stop offset="1" stopColor="var(--strike-arcane-hi)" stopOpacity=".85" />
        </linearGradient>
      </defs>
      <path d="M-148 0 Q-60 -12 0 -10 A10 10 0 0 1 0 10 Q-60 12 -148 0 Z" fill={`url(#${id}t)`} />
      <path
        d="M-120 0 Q-50 -4 0 -3 L0 3 Q-50 4 -120 0 Z"
        fill="var(--strike-arcane-hi)"
        fillOpacity=".5"
      />
      {[
        [-40, -9, 2],
        [-74, 7, 1.6],
        [-104, -5, 1.3],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill="var(--strike-arcane-hi)" fillOpacity=".8" />
      ))}
      <circle r="20" fill={`url(#${id}c)`} />
      <circle r="5" fill="var(--ember-hi)" />
    </svg>
  );
}

const ART = { melee: <BladeSweep />, shooting: <ArrowShape streak />, magic: <ArcaneBolt /> };
const MOVE = { melee: "strike-sweep", shooting: "strike-arc", magic: undefined };

/** The attack flying its way, turned along it; a blade sweeping, an arrow on its arc. */
export function StrikeFlight({
  theme,
  flight,
}: {
  theme: Exclude<StrikeTheme, "other">;
  flight: Flight;
}) {
  const style = {
    "--sx": `${flight.from.x}px`,
    "--sy": `${flight.from.y}px`,
    "--ex": `${flight.to.x}px`,
    "--ey": `${flight.to.y}px`,
    "--angle": `${flight.angle}deg`,
    "--lift": `${flight.arc.lift}px`,
    "--tilt": `${flight.arc.tilt}deg`,
  } as CSSProperties;
  return (
    <div data-strike-flight={theme} className="strike-piece strike-flight" style={style}>
      <div className={MOVE[theme]} style={{ transformOrigin: "0 0" }}>
        {ART[theme]}
      </div>
    </div>
  );
}

/** The motes a bolt sheds along its way, each glowing up as it passes and drifting off. */
export function StrikeMotes({ flight }: { flight: Flight }) {
  return flight.motes.map((mote) => (
    <div
      key={mote.at}
      className="strike-piece"
      style={{ opacity: 1, transform: `translate(${mote.x}px, ${mote.y}px)` }}
    >
      <svg
        width="16"
        height="16"
        viewBox="-8 -8 16 16"
        className="strike-mote"
        style={{ ...svgAt(-8, -8), "--at": mote.at } as CSSProperties}
      >
        <circle r="5" fill="var(--strike-arcane)" fillOpacity=".5" />
        <circle r="2.2" fill="var(--strike-arcane-hi)" />
      </svg>
    </div>
  ));
}
