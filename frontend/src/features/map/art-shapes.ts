/**
 * The shapes of the app's own drawing of Mordheim (MapArt), made once from a seeded random
 * sequence so every page draws the same city: the walls, the river Stir, the blocks of houses
 * and the streets between the gates. Drawn on the 1600 × 1000 sheet of `ART_SIZE`.
 */
import type { Point } from "./map-geometry";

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
export const HAMLETS: Point[] = [
  { x: 963, y: 83 },
  { x: 1512, y: 660 },
];
const SQUARES: Point[] = [
  { x: 629, y: 480 },
  { x: 1016, y: 484 },
  { x: 621, y: 214 },
  { x: 427, y: 650 },
  { x: 819, y: 615 },
  { x: 1155, y: 470 },
];

/** A seeded sequence (mulberry32), so the drawing never changes between visits. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function riverDistance(point: Point) {
  return Math.min(...RIVER.slice(1).map((b, i) => distanceToSegment(point, RIVER[i], b)));
}

const near = (p: Point, q: Point, room: number) => Math.hypot(p.x - q.x, p.y - q.y) < room;

/** The wall's outline as a path, a little uneven, as a hand would draw it. */
export function wallPath(random = seeded(7)) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const point = wallPoint((i / 96) * Math.PI * 2);
    return { x: point.x + (random() - 0.5) * 4, y: point.y + (random() - 0.5) * 4 };
  });
  return `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`;
}

/** Towers along the wall, every so often. */
export function towers(): Point[] {
  return Array.from({ length: 28 }, (_, i) => wallPoint((i / 28) * Math.PI * 2 + 0.05));
}

/**
 * The blocks of houses as one path of small rectangles: inside the walls, off the river, and
 * clear of the squares and the crater where the districts' markers sit.
 */
export function blocksPath(random = seeded(1349)) {
  const parts: string[] = [];
  for (let y = 140; y < 900; y += 21) {
    for (let x = 175; x < 1370; x += 24) {
      const p = { x: x + (random() - 0.5) * 10, y: y + (random() - 0.5) * 8 };
      const w = 9 + random() * 10;
      const h = 7 + random() * 8;
      const open =
        wallDistance(p) > 0.9 ||
        riverDistance(p) < 42 ||
        near(p, PIT, 95) ||
        near(p, ISLAND, 50) ||
        SQUARES.some((square) => near(p, square, 40)) ||
        random() < 0.12;
      if (!open)
        parts.push(
          `M${p.x.toFixed(1)} ${p.y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`
        );
    }
  }
  return parts.join("");
}

/** Little houses round a settlement outside the walls. */
export function hamletPath(centre: Point, random: () => number) {
  return Array.from({ length: 14 }, () => {
    const angle = random() * Math.PI * 2;
    const reach = 14 + random() * 36;
    const x = centre.x + Math.cos(angle) * reach;
    const y = centre.y + Math.sin(angle) * reach * 0.7;
    return `M${x.toFixed(1)} ${y.toFixed(1)}h12v9h-12Z`;
  }).join("");
}

/** The streets: from each gate towards the market, bending as old streets do. */
export function streetsPath(random = seeded(42)) {
  const market = { x: 1016, y: 484 };
  const ends = [
    ...Object.values(GATES),
    { x: 629, y: 480 },
    { x: 427, y: 650 },
    { x: 485, y: 335 },
  ];
  return ends
    .map((from) => {
      const bend = {
        x: (from.x + market.x) / 2 + (random() - 0.5) * 120,
        y: (from.y + market.y) / 2 + (random() - 0.5) * 120,
      };
      return `M${from.x} ${from.y}Q${bend.x.toFixed(0)} ${bend.y.toFixed(0)} ${market.x} ${market.y}`;
    })
    .join("");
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

/**
 * The sheet's edge, torn by hand (William, 3 Dec 2026: "burned and ripped"): a ragged line a
 * little in from the paper's edge, with here and there a rip biting deep into it and the
 * corners worn round. Drawn the same every time.
 */
export function tornEdgePath(random = seeded(99), width = 1600, height = 1000) {
  const side = (from: Point, to: Point, steps: number) =>
    Array.from({ length: steps }, (_, i) => ({
      t: i / steps,
      from,
      to,
      inset: 8 + random() * 18,
    }));
  const points = [
    ...side({ x: 0, y: 0 }, { x: width, y: 0 }, 96),
    ...side({ x: width, y: 0 }, { x: width, y: height }, 60),
    ...side({ x: width, y: height }, { x: 0, y: height }, 96),
    ...side({ x: 0, y: height }, { x: 0, y: 0 }, 60),
  ];
  // a rip: one point torn deep, its neighbours half as deep
  for (let i = 0; i < points.length; i++) {
    if (random() < 0.06) {
      const depth = 26 + random() * 46;
      points[i].inset += depth;
      points[(i + 1) % points.length].inset += depth * (0.3 + random() * 0.3);
      points[(i + points.length - 1) % points.length].inset += depth * (0.3 + random() * 0.3);
    }
  }
  const corner = 70;
  return `M${points
    .map(({ t, from, to, inset }) => {
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      // worn corners: the paper gives way further in as a corner nears
      const near = Math.min(
        Math.hypot(x, y),
        Math.hypot(width - x, y),
        Math.hypot(x, height - y),
        Math.hypot(width - x, height - y)
      );
      const worn = inset + Math.max(0, corner - near) * 0.6;
      // along the side too, so a corner is torn in from both edges and never spikes out
      const along = (value: number, size: number) => Math.min(Math.max(value, worn), size - worn);
      const at =
        from.y === to.y
          ? { x: along(x, width), y: from.y === 0 ? worn : height - worn }
          : { x: from.x === 0 ? worn : width - worn, y: along(y, height) };
      return `${at.x.toFixed(1)} ${at.y.toFixed(1)}`;
    })
    .join("L")}Z`;
}

/** Tea stains on the sheet: where each lies and how big, the same every time. */
export function teaStains(random = seeded(4242), width = 1600, height = 1000) {
  return Array.from({ length: 9 }, (_, i) => ({
    x: random() * width,
    y: random() * height,
    size: 40 + random() * 110,
    seed: 900 + i,
  }));
}

/** Scorch marks along the edge: points on the sheet's border where it burned deeper. */
export function scorches(random = seeded(777), width = 1600, height = 1000) {
  return Array.from({ length: 14 }, (_, i) => {
    const along = random() * 2 * (width + height);
    const at =
      along < width
        ? { x: along, y: 0 }
        : along < width + height
          ? { x: width, y: along - width }
          : along < 2 * width + height
            ? { x: 2 * width + height - along, y: height }
            : { x: 0, y: 2 * (width + height) - along };
    return { ...at, size: 50 + random() * 90, seed: 1300 + i };
  });
}
