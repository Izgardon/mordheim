import { useId, type ReactNode } from "react";

import StrikeScatter from "./StrikeScatter";
import type { ThrowSpec } from "./scatter-art";
import type { StrikeTheme } from "./strike-plan";

/**
 * Where an attack lands (William, 10 Dec 2026: "make it a bit more"): a blade's cut across the
 * card or chip with its bright edge, its smear and its sparks; an arrow driven in, quivering, its
 * splinters flying; a burst of cold light ringing out with its sparks and motes; or a heavy blow,
 * its shock and cracks. Our own drawings, -50 to 50 across; styles/motion.css plays them.
 */
const SPARKS: ThrowSpec = { count: 12, near: 6, far: [26, 54], size: [3, 6] };
const SPLINTERS: ThrowSpec = {
  count: 8,
  from: 110,
  to: 250,
  near: 4,
  far: [20, 44],
  size: [2, 3.6],
};
const ARCANE_SPARKS: ThrowSpec = { count: 14, near: 10, far: [30, 60], size: [2.6, 5] };
const MOTES: ThrowSpec = { count: 7, near: 12, far: [24, 48], size: [1.4, 2.6] };
const DUST: ThrowSpec = { count: 10, near: 10, far: [24, 50], size: [2, 3.4] };

function Flare({ hot, cold }: { hot: string; cold: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={hot} />
          <stop offset=".45" stopColor={cold} stopOpacity=".7" />
          <stop offset="1" stopColor={cold} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="strike-flare strike-own-box" r="26" fill={`url(#${id})`} />
    </>
  );
}

function Rings({ colours, width }: { colours: string[]; width: number }) {
  return (
    <g className="strike-burst strike-own-box">
      {colours.map((colour, index) => (
        <circle
          key={colour}
          r={36 - index * 9}
          fill="none"
          stroke={colour}
          strokeWidth={width - index * 1.5}
        />
      ))}
    </g>
  );
}

/** A blade's cut across the card: the smear, the dark gash and its bright edge, drawn as it lands. */
export function SlashCut({ backhand }: { backhand: boolean }) {
  const cut = backhand ? "M96 88 Q 50 50 4 8" : "M4 88 Q 50 50 96 8";
  const line = (className: string, stroke: string, width: number, shift = 0) => (
    <path
      d={cut}
      pathLength={1}
      className={className}
      transform={shift ? `translate(0 ${shift})` : undefined}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  );
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0 overflow-visible"
    >
      {line("strike-smear", "var(--ember)", 26, 5)}
      {line("strike-cut", "var(--strike-cut)", 10)}
      {line("strike-edge", "var(--color-title)", 2.5, -2.5)}
      {line("strike-edge", "var(--ember-hi)", 4, -1)}
    </svg>
  );
}

function Melee({ seed }: { seed: number }) {
  return (
    <>
      <Flare hot="var(--color-title)" cold="var(--ember)" />
      <Rings colours={["var(--ember-hi)"]} width={3} />
      <StrikeScatter
        seed={seed}
        piece="spark"
        colours={["var(--ember-hi)", "var(--color-title)", "var(--ember)"]}
        spec={SPARKS}
      />
    </>
  );
}

function Shooting({ seed, angle }: { seed: number; angle: number }) {
  return (
    <>
      <Rings colours={["var(--brass-hi)"]} width={2.4} />
      <g transform={`rotate(${angle})`}>
        <StrikeScatter
          seed={seed}
          piece="splinter"
          colours={["var(--brass-dim)", "var(--color-kind-skill)", "var(--iron-hi)"]}
          spec={SPLINTERS}
        />
      </g>
    </>
  );
}

function Magic({ seed }: { seed: number }) {
  return (
    <>
      <circle className="strike-burst strike-own-box" r="30" fill="var(--strike-arcane-deep)" />
      <Flare hot="var(--strike-arcane-hi)" cold="var(--strike-arcane)" />
      <Rings colours={["var(--strike-arcane)", "var(--strike-arcane-hi)"]} width={4} />
      <StrikeScatter
        seed={seed}
        piece="spark"
        colours={["var(--strike-arcane-hi)", "var(--strike-arcane)", "var(--ember-hi)"]}
        spec={ARCANE_SPARKS}
      />
      <StrikeScatter
        seed={seed + 1}
        piece="mote"
        colours={["var(--strike-arcane-hi)", "var(--strike-arcane)"]}
        spec={MOTES}
      />
    </>
  );
}

const CRACKS = [0, 47, 98, 141, 187, 232, 279, 322];

function Heavy({ seed }: { seed: number }) {
  return (
    <>
      <circle
        className="strike-burst strike-own-box"
        r="22"
        fill="var(--strike-cut)"
        opacity=".7"
      />
      <Flare hot="var(--color-title)" cold="var(--brass-hi)" />
      <Rings colours={["var(--brass-hi)", "var(--color-title)", "var(--brass)"]} width={8} />
      {CRACKS.map((turn, index) => (
        <g key={turn} transform={`rotate(${turn})`}>
          {/* the shock's bright lines, then the dark cracks it leaves */}
          <path
            d={`M14 0 L${44 + (index % 3) * 5} 0`}
            pathLength={1}
            className="strike-edge"
            fill="none"
            stroke="var(--brass-hi)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d={`M10 0 L18 ${index % 2 ? 3 : -3} L26 ${index % 2 ? -1 : 2} L${32 + (index % 3) * 4} 0`}
            pathLength={1}
            className="strike-cut"
            fill="none"
            stroke="var(--strike-cut)"
            strokeWidth="3"
            strokeLinejoin="bevel"
          />
        </g>
      ))}
      <StrikeScatter
        seed={seed}
        piece="splinter"
        colours={["var(--iron-hi)", "var(--brass-dim)", "var(--brass-hi)"]}
        spec={DUST}
      />
    </>
  );
}

/** Each kind of hit's drawing, -50 to 50 across, about its middle. */
export function impactArt(theme: StrikeTheme, seed: number, angle: number): ReactNode {
  if (theme === "melee") return <Melee seed={seed} />;
  if (theme === "shooting") return <Shooting seed={seed} angle={angle} />;
  if (theme === "magic") return <Magic seed={seed} />;
  return <Heavy seed={seed} />;
}
