import type { Point } from "../map-geometry";
import type { MapConnection } from "../types";

export type ScreenRoad = { road: MapConnection; from: Point; to: Point; lit: boolean };

/**
 * The roads between districts as red lines over the picture, drawn in the frame's own pixels so
 * they keep their width at any zoom; the open district's roads stand out.
 */
export default function ConnectionLines({
  roads,
  width,
  height,
  dimmed,
}: {
  roads: ScreenRoad[];
  width: number;
  height: number;
  /** A district is open: the roads not its own fade back. */
  dimmed: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      className="pointer-events-none absolute left-0 top-0"
    >
      {roads.map(({ road, from, to, lit }) => (
        <line
          key={road.id}
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
          stroke={lit ? "#d6332a" : "#b3261e"}
          strokeOpacity={dimmed && !lit ? 0.35 : 0.85}
          strokeWidth={lit ? 5 : 3.5}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
