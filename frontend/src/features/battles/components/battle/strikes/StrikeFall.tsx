import { useMemo } from "react";

import { spatterShapes } from "./blood-art";
import type { ThrowSpec } from "./scatter-art";
import StrikeScatter from "./StrikeScatter";
import type { Box } from "./strike-geometry";

const at = (box: Box) => ({
  transform: `translate(${box.left}px, ${box.top}px)`,
  width: box.width,
  height: box.height,
});

/** The drops thrown out past the splash, landing and staying a while. */
const DROPLETS: ThrowSpec = { count: 11, near: 10, far: [40, 72], size: [1.6, 3.4] };

/**
 * Blood in old blood, struck across the card: a splash, its darker heart and its drops, and
 * droplets thrown out past it.
 */
export function BloodSpatter({ seed, size }: { seed: number; size: number }) {
  const shapes = useMemo(() => spatterShapes(seed), [seed]);
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" className="overflow-visible">
      <StrikeScatter
        seed={seed + 7}
        piece="drop"
        colours={["var(--strike-blood)", "var(--strike-blood-dark)"]}
        spec={DROPLETS}
      />
      <g transform={`rotate(${shapes.turn})`}>
        <g className="strike-spatter strike-own-box">
          <path d={shapes.splash} fill="var(--strike-blood)" fillOpacity=".92" />
          <path d={shapes.heart} fill="var(--strike-blood-dark)" />
          {shapes.drops.map((drop, index) => (
            <ellipse
              key={index}
              rx={drop.rx}
              ry={drop.ry}
              fill="var(--strike-blood)"
              transform={`rotate(${drop.turn}) translate(${drop.far} 0)`}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}

/** His stat line cracking: a jagged break across it with two splits off it, and its lit edge. */
export function StatCrack() {
  const crack =
    "M0 11 L12 8 L21 13 L33 7 L41 12 L55 6 L63 13 L74 9 L86 14 L100 8 M33 7 L37 1 M63 13 L66 19";
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      className="absolute inset-0"
    >
      <path
        d={crack}
        pathLength={1}
        className="strike-crack"
        fill="none"
        stroke="var(--strike-cut)"
        strokeWidth="4"
        strokeLinejoin="bevel"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={crack}
        pathLength={1}
        className="strike-crack"
        transform="translate(0 1.2)"
        fill="none"
        stroke="var(--color-muted)"
        strokeOpacity=".7"
        strokeWidth="1"
        strokeLinejoin="bevel"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * A model going out of action (William, 10 Dec 2026): the card takes the blood, its droplets
 * flying out, dims, and the crack spreads across its stat line, before it settles into its own
 * out-of-action look.
 */
export default function StrikeFall({ seed, card, crack }: { seed: number; card: Box; crack: Box }) {
  const size = Math.min(190, Math.max(96, Math.min(card.width, card.height) * 1.1));
  return (
    <>
      <div data-strike-fall className="strike-piece strike-hit" style={at(card)}>
        <div className="strike-dim absolute inset-0 bg-page" />
      </div>
      <div className="strike-piece strike-hit" style={at(crack)}>
        <StatCrack />
      </div>
      <div
        className="strike-piece strike-hit"
        style={{
          transform: `translate(${card.left + card.width / 2 - size / 2}px, ${card.top + card.height / 2 - size / 2}px)`,
        }}
      >
        <BloodSpatter seed={seed} size={size} />
      </div>
    </>
  );
}
