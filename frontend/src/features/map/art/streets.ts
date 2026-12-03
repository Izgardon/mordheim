/**
 * The streets of the city: the great roads and streets of `roadPlan` drawn as smooth curves, then a
 * web of lesser streets and alleys grown off them as old towns grow, each winding a little and
 * stopping at the walls, the river, the Pit, a landmark's ground or another street.
 */
import type { Point } from "../map-geometry";
import { add, along } from "./forms";
import {
  BRIDGE,
  PIT,
  RIVER_HALF,
  WALL,
  onIsland,
  riverDistance,
  wallDistance,
  wallPoint,
} from "./geography";
import { StreetGrid } from "./grid";
import { bridgeEnds, inClearing, roadPlan } from "./places";
import { seeded, type Random } from "./random";

export type StreetKind = "road" | "lane" | "alley";
export type Street = { points: Point[]; kind: StreetKind; width: number };

export const WIDTH: Record<StreetKind, number> = { road: 12, lane: 7, alley: 4 };

/** A smooth curve through the points (Catmull-Rom), as points about `step` apart. */
export function smooth(points: Point[], step = 4): Point[] {
  const out: Point[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const count = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
    for (let k = 1; k <= count; k++) {
      const t = k / count;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: at(p0.x, p1.x, p2.x, p3.x), y: at(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/** Ground a street may run over: inside the walls, off the river, clear of the Pit and the Rock. */
export function buildable(p: Point, margin = 0) {
  return (
    wallDistance(p) < 0.86 &&
    riverDistance(p) > RIVER_HALF + 5 + margin &&
    Math.hypot(p.x - PIT.x, p.y - PIT.y) > 96 + margin &&
    !onIsland(p, 12)
  );
}

/** A lesser street grown from `from` heading `heading`, or nothing if it gets nowhere. */
function grow(
  grid: StreetGrid,
  from: Point,
  heading: number,
  length: number,
  kind: StreetKind,
  random: Random
) {
  const points = [from];
  let at = from;
  let turn = (random() - 0.5) * 0.05;
  for (let walked = 0; walked < length; walked += 5) {
    turn += (random() - 0.5) * 0.04;
    heading += turn;
    at = add(at, along(heading), 5);
    if (!buildable(at) || inClearing(at, -4)) break;
    points.push(at);
    // run into another street and join it there
    if (walked > 14 && !grid.clear(at, WIDTH[kind] / 2 + 1)) break;
  }
  return points.length > 4 ? points : null;
}

/** A lane just inside the walls, broken where the river passes. */
function wallLane(): Point[][] {
  const scale = 0.84 ** (1 / WALL.power);
  const runs: Point[][] = [[]];
  for (let i = 0; i <= 240; i++) {
    const p = wallPoint((i / 240) * Math.PI * 2);
    const at = { x: WALL.cx + (p.x - WALL.cx) * scale, y: WALL.cy + (p.y - WALL.cy) * scale };
    if (riverDistance(at) < RIVER_HALF + 8) {
      if (runs[runs.length - 1].length) runs.push([]);
    } else runs[runs.length - 1].push(at);
  }
  return runs.filter((run) => run.length > 3);
}

export type StreetMap = {
  streets: Street[];
  grid: StreetGrid;
  bridge: { west: Point; east: Point };
};

/** Every street of the city, and a grid of them for the houses to follow. */
export function layStreets(random = seeded(42)): StreetMap {
  const bridge = bridgeEnds(BRIDGE.y, BRIDGE.x);
  const plan = roadPlan(bridge);
  const grid = new StreetGrid();
  const streets: Street[] = [];
  const keep = (points: Point[], kind: StreetKind) => {
    streets.push({ points, kind, width: WIDTH[kind] });
    grid.addStreet(points, WIDTH[kind]);
  };
  plan.main.forEach((road) => keep(smooth(road), "road"));
  plan.streets.forEach((street) => keep(smooth(street), "lane"));
  wallLane().forEach((run) => keep(run, "lane"));
  // lesser streets off the roads and streets, then alleys off those
  for (const [parentKind, kind, every, reach] of [
    ["road", "lane", 13, [50, 170]],
    ["lane", "lane", 22, [40, 120]],
    ["lane", "alley", 9, [18, 70]],
  ] as const) {
    for (const parent of streets.filter((street) => street.kind === parentKind)) {
      for (let i = every; i < parent.points.length - 3; i += every + Math.floor(random() * every)) {
        const p = parent.points[i];
        const q = parent.points[i + 1];
        const side = random() < 0.5 ? 1 : -1;
        const heading =
          Math.atan2(q.y - p.y, q.x - p.x) + side * (Math.PI / 2 + (random() - 0.5) * 0.7);
        const start = add(p, along(heading), parent.width / 2 + 1);
        const grown = grow(
          grid,
          start,
          heading,
          reach[0] + random() * (reach[1] - reach[0]),
          kind,
          random
        );
        if (grown) keep([p, ...grown], kind);
      }
    }
  }
  return { streets, grid, bridge };
}
