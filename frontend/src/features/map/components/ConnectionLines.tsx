import type { Point } from "../map-geometry";
import type { MapConnection } from "../types";

export type ScreenRoad = { road: MapConnection; from: Point; to: Point; lit: boolean };

/** A road cut back by `gap` at each end, so it stops at the districts' rings; none if too short. */
export function trimRoad(from: Point, to: Point, gap: number) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length <= gap * 2) return null;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  return {
    from: { x: from.x + ux * gap, y: from.y + uy * gap },
    to: { x: to.x - ux * gap, y: to.y - uy * gap },
  };
}

/**
 * The roads between districts as red lines over the picture, drawn in the frame's own pixels so
 * they keep their width at any zoom; the open district's roads stand out. Each stops `gap` short
 * of its districts, at their rings (an empty ring shows the map through it).
 */
export default function ConnectionLines({
  roads,
  width,
  height,
  dimmed,
  gap,
}: {
  roads: ScreenRoad[];
  width: number;
  height: number;
  /** A district is open: the roads not its own fade back. */
  dimmed: boolean;
  /** The rings' radius on the screen. */
  gap: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      className="pointer-events-none absolute left-0 top-0"
    >
      {roads.map(({ road, from, to, lit }) => {
        const ends = trimRoad(from, to, gap);
        return ends ? (
          <line
            key={road.id}
            x1={ends.from.x}
            y1={ends.from.y}
            x2={ends.to.x}
            y2={ends.to.y}
            stroke={lit ? "#d6332a" : "#b3261e"}
            strokeOpacity={dimmed && !lit ? 0.35 : 0.85}
            strokeWidth={lit ? 5 : 3.5}
            strokeLinecap="round"
          />
        ) : null;
      })}
    </svg>
  );
}
