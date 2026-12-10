import type { ComponentType } from "react";

import type { Point } from "./strike-geometry";
import type { StrikeTheme } from "./strike-plan";

/**
 * The wind-up where the attack sets off, on the killer's card edge facing his target (William,
 * 10 Dec 2026): a blade's glint, a bow drawn and loosed with its twang, or magic gathering in a
 * closing swirl to a bright point. Our own drawings, pointing along +x; styles/motion.css moves
 * them in the strike's first beat.
 */
function Glint() {
  return (
    <g className="strike-glint strike-own-box">
      <path
        d="M0 -22 L4 -4 L22 0 L4 4 L0 22 L-4 4 L-22 0 L-4 -4 Z"
        fill="var(--color-title)"
        fillOpacity=".95"
      />
      <path d="M0 -12 L2 -2 L12 0 L2 2 L0 12 L-2 2 L-12 0 L-2 -2 Z" fill="var(--ember-hi)" />
      <path
        d="M-30 18 Q-6 -2 26 -26"
        fill="none"
        stroke="var(--ember-hi)"
        strokeOpacity=".7"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </g>
  );
}

function Bow() {
  return (
    <g>
      <path
        d="M0 -26 Q16 0 0 26"
        fill="none"
        stroke="var(--brass)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        className="strike-string"
        d="M0 -26 L-20 0 L0 26"
        fill="none"
        stroke="var(--color-title)"
        strokeOpacity=".85"
        strokeWidth="1.2"
      />
      <g className="strike-twang strike-own-box">
        {[10, 18].map((r) => (
          <path
            key={r}
            d={`M${r * 0.5} ${-r} Q${r * 1.3} 0 ${r * 0.5} ${r}`}
            fill="none"
            stroke="var(--brass-hi)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        ))}
      </g>
    </g>
  );
}

function Gather() {
  return (
    <>
      <g className="strike-gather strike-own-box">
        <circle
          r="22"
          fill="none"
          stroke="var(--strike-arcane)"
          strokeWidth="2.4"
          strokeDasharray="26 12"
          strokeLinecap="round"
        />
        <circle
          r="13"
          fill="none"
          stroke="var(--strike-arcane-hi)"
          strokeWidth="1.6"
          strokeDasharray="14 9"
          strokeLinecap="round"
          transform="rotate(70)"
        />
      </g>
      <circle r="5" fill="var(--strike-arcane-hi)" />
      <circle r="2.4" fill="var(--ember-hi)" />
    </>
  );
}

const ART: Record<Exclude<StrikeTheme, "other">, ComponentType> = {
  melee: Glint,
  shooting: Bow,
  magic: Gather,
};

export default function StrikeWindup({
  theme,
  at,
  angle,
}: {
  theme: Exclude<StrikeTheme, "other">;
  at: Point;
  angle: number;
}) {
  const Art = ART[theme];
  return (
    <div
      data-strike-windup={theme}
      className="strike-piece strike-windup"
      style={{ transform: `translate(${at.x}px, ${at.y}px) rotate(${angle}deg)` }}
    >
      <svg
        width="80"
        height="80"
        viewBox="-40 -40 80 80"
        className="overflow-visible"
        style={{ position: "absolute", left: -40, top: -40 }}
      >
        <Art />
      </svg>
    </div>
  );
}
