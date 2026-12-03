/**
 * Where things are on the app's drawing of Mordheim (the 1600 × 1000 sheet of `ART_SIZE`): the
 * walls, the river Stir, The Rock, Middle Bridge, the Pit, the gates and the hamlets outside. The
 * default layout's districts (catalogue_import/sources/campaign-maps/mordheim.json) sit on these
 * places, so they stay where they are.
 */
import type { Point } from "../map-geometry";

/** The walls: a rounded oblong (a superellipse) about the city's middle. */
export const WALL = { cx: 765, cy: 505, rx: 605, ry: 385, power: 2.6 };

/** The river Stir, north to south, through Middle Bridge and round The Rock's island. */
export const RIVER: Point[] = [
  { x: 905, y: -10 },
  { x: 862, y: 120 },
  { x: 800, y: 290 },
  { x: 705, y: 410 },
  { x: 636, y: 480 },
  { x: 640, y: 600 },
  { x: 655, y: 725 },
  { x: 700, y: 860 },
  { x: 735, y: 1010 },
];
/** Half the river's width, bank to bank. */
export const RIVER_HALF = 27;

export const ISLAND = { x: 652, y: 728, rx: 46, ry: 34 };
export const BRIDGE = { x: 636, y: 480 };
export const PIT = { x: 1008, y: 664 };

/** The gates, by name of the district beside each, and the settlements outside the walls. */
export const GATES: Record<string, Point> = {
  "West Gate": { x: 179, y: 358 },
  "River Gate": { x: 850, y: 160 },
  "East Gate": { x: 1323, y: 615 },
  "South Gate": { x: 765, y: 858 },
};
/** Sigmar Haven, Brigandsburg, Cutthroat's Den and Black Pit Settlement. */
export const HAMLETS: Point[] = [
  { x: 963, y: 83 },
  { x: 1512, y: 660 },
  { x: 120, y: 225 },
  { x: 936, y: 918 },
];

/** How far inside the walls a point is: under 1 inside, 1 on the wall. */
export function wallDistance(point: Point) {
  const dx = Math.abs(point.x - WALL.cx) / WALL.rx;
  const dy = Math.abs(point.y - WALL.cy) / WALL.ry;
  return dx ** WALL.power + dy ** WALL.power;
}

/** The point of the wall in a direction from the middle (radians). */
export function wallPoint(angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const exponent = 2 / WALL.power;
  return {
    x: WALL.cx + WALL.rx * Math.sign(c) * Math.abs(c) ** exponent,
    y: WALL.cy + WALL.ry * Math.sign(s) * Math.abs(s) ** exponent,
  };
}

/** The wall's direction (radians) towards a point, so `wallPoint` of it lies beside the point. */
export function wallAngle(point: Point) {
  return Math.atan2((point.y - WALL.cy) / WALL.ry, (point.x - WALL.cx) / WALL.rx);
}

/** Where each gate's gatehouse stands on the wall. */
export function gatehouse(name: string): Point {
  return wallPoint(wallAngle(GATES[name]));
}

export function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** The river's course as points every few pixels along its smooth curve (riverPath's). */
export const RIVER_COURSE: Point[] = (() => {
  const points: Point[] = [RIVER[0]];
  const quad = (a: Point, c: Point, b: Point, t: number) => ({
    x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
    y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
  });
  let from = RIVER[0];
  for (let i = 1; i < RIVER.length; i++) {
    const control = RIVER[i - 1];
    const to = { x: (RIVER[i - 1].x + RIVER[i].x) / 2, y: (RIVER[i - 1].y + RIVER[i].y) / 2 };
    for (let t = 0.1; t <= 1.001; t += 0.1) points.push(quad(from, control, to, t));
    from = to;
  }
  points.push(RIVER[RIVER.length - 1]);
  return points;
})();

/** Beyond this the river's distance is only ever compared, so `riverDistance` says no more than "this far". */
const RIVER_REACH = 120;
const RIVER_CELL = 40;
/** The river's segments near each cell of a coarse grid over the sheet, made on first use. */
let riverCells: Map<number, number[]> | null = null;

function riverSegmentsNear(point: Point) {
  if (!riverCells) {
    riverCells = new Map();
    for (let i = 1; i < RIVER_COURSE.length; i++) {
      const a = RIVER_COURSE[i - 1];
      const b = RIVER_COURSE[i];
      const x0 = Math.floor((Math.min(a.x, b.x) - RIVER_REACH) / RIVER_CELL);
      const x1 = Math.floor((Math.max(a.x, b.x) + RIVER_REACH) / RIVER_CELL);
      const y0 = Math.floor((Math.min(a.y, b.y) - RIVER_REACH) / RIVER_CELL);
      const y1 = Math.floor((Math.max(a.y, b.y) + RIVER_REACH) / RIVER_CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const cell = cx * 4096 + cy;
          riverCells.set(cell, [...(riverCells.get(cell) ?? []), i]);
        }
      }
    }
  }
  return (
    riverCells.get(Math.floor(point.x / RIVER_CELL) * 4096 + Math.floor(point.y / RIVER_CELL)) ?? []
  );
}

/** How far a point is from the river's middle: exact within `RIVER_REACH`, else at least that far. */
export function riverDistance(point: Point) {
  let best = RIVER_REACH;
  for (const i of riverSegmentsNear(point)) {
    best = Math.min(best, distanceToSegment(point, RIVER_COURSE[i - 1], RIVER_COURSE[i]));
  }
  return best;
}

/** The river's way (a unit vector, downstream) nearest a point. */
export function riverHeading(point: Point): Point {
  let best = Infinity;
  let heading = { x: 0, y: 1 };
  for (let i = 1; i < RIVER_COURSE.length; i++) {
    const a = RIVER_COURSE[i - 1];
    const b = RIVER_COURSE[i];
    const d = distanceToSegment(point, a, b);
    if (d < best) {
      best = d;
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      heading = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    }
  }
  return heading;
}

/** The river's course as a smooth path through its points. */
export function riverPath() {
  const [first, ...rest] = RIVER;
  const segments = rest.map((point, i) => {
    const before = RIVER[i];
    const mid = { x: (before.x + point.x) / 2, y: (before.y + point.y) / 2 };
    return `Q${before.x} ${before.y} ${mid.x} ${mid.y}`;
  });
  const last = RIVER[RIVER.length - 1];
  return `M${first.x} ${first.y}${segments.join("")}L${last.x} ${last.y}`;
}

export const near = (p: Point, q: Point, room: number) => Math.hypot(p.x - q.x, p.y - q.y) < room;

/** On the island of The Rock (with a little shore round it). */
export function onIsland(point: Point, shore = 0) {
  const dx = (point.x - ISLAND.x) / (ISLAND.rx + shore);
  const dy = (point.y - ISLAND.y) / (ISLAND.ry + shore);
  return dx * dx + dy * dy < 1;
}
