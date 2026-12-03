/**
 * Outside the walls: a patchwork of fields with their furrows and hedges, copses and lone trees,
 * hills drawn in hachures, a marsh by the river, and the dirt roads out of the gates to the hamlets
 * of Sigmar Haven and Brigandsburg and on off the sheet.
 */
import type { Point } from "../map-geometry";
import { add, along, lerp, tree } from "./forms";
import { RIVER_HALF, riverDistance, wallDistance } from "./geography";
import type { Pen } from "./pen";
import { between, seeded, type Random } from "./random";
import { smooth } from "./streets";

/** Ground the cartography keeps: the title, the compass and the scale. */
export const KEPT = [
  { low: { x: 40, y: 30 }, high: { x: 470, y: 175 } },
  { low: { x: 1380, y: 780 }, high: { x: 1580, y: 980 } },
  { low: { x: 60, y: 900 }, high: { x: 330, y: 980 } },
];
const kept = (p: Point, room = 0) =>
  KEPT.some(
    ({ low, high }) =>
      p.x > low.x - room && p.x < high.x + room && p.y > low.y - room && p.y < high.y + room
  );

export const HILLS = [
  { at: { x: 105, y: 760 }, r: 60 },
  { at: { x: 1450, y: 190 }, r: 70 },
  { at: { x: 1250, y: 70 }, r: 45 },
  { at: { x: 560, y: 960 }, r: 45 },
];
const MARSH = { at: { x: 640, y: 945 }, rx: 70, ry: 30 };

/** The tracks out of the gates, each as points a curve passes through. */
export const TRACKS: Point[][] = [
  [
    { x: 172, y: 358 },
    { x: 120, y: 350 },
    { x: 70, y: 325 },
    { x: 10, y: 318 },
  ],
  [
    { x: 1370, y: 622 },
    { x: 1430, y: 640 },
    { x: 1512, y: 660 },
    { x: 1560, y: 700 },
    { x: 1610, y: 740 },
  ],
  [
    { x: 906, y: 116 },
    { x: 930, y: 98 },
    { x: 963, y: 83 },
    { x: 1010, y: 50 },
    { x: 1060, y: -10 },
  ],
  [
    { x: 765, y: 900 },
    { x: 780, y: 940 },
    { x: 800, y: 1010 },
  ],
  [
    { x: 1512, y: 660 },
    { x: 1530, y: 560 },
    { x: 1560, y: 470 },
    { x: 1610, y: 420 },
  ],
  [
    { x: 150, y: 353 },
    { x: 142, y: 300 },
    { x: 126, y: 252 },
    { x: 120, y: 225 },
  ],
  [
    { x: 771, y: 905 },
    { x: 822, y: 926 },
    { x: 880, y: 929 },
    { x: 936, y: 918 },
  ],
];
export const HAMLET_ROOM = 55;

function open(p: Point, hamlets: Point[]) {
  return (
    wallDistance(p) > 1.1 &&
    riverDistance(p) > RIVER_HALF + 14 &&
    !kept(p, 6) &&
    hamlets.every((h) => Math.hypot(p.x - h.x, p.y - h.y) > HAMLET_ROOM + 10) &&
    HILLS.every((hill) => Math.hypot(p.x - hill.at.x, p.y - hill.at.y) > hill.r) &&
    ((p.x - MARSH.at.x) / MARSH.rx) ** 2 + ((p.y - MARSH.at.y) / MARSH.ry) ** 2 > 1
  );
}

const nearTrack = (p: Point, lines: Point[][], room: number) =>
  lines.some((line) => line.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < room));

function fields(pen: Pen, random: Random, hamlets: Point[], tracks: Point[][]) {
  const cols = 24;
  const rows = 17;
  const lattice = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: cols + 1 }, (_, i) => ({
      x: (i / cols) * 1640 - 20 + between(random, -16, 16),
      y: (j / rows) * 1040 - 20 + between(random, -12, 12),
    }))
  );
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const quad = [lattice[j][i], lattice[j][i + 1], lattice[j + 1][i + 1], lattice[j + 1][i]];
      const middle = lerp(lerp(quad[0], quad[2], 0.5), lerp(quad[1], quad[3], 0.5), 0.5);
      if (!open(middle, hamlets) || nearTrack(middle, tracks, 26)) continue;
      if (quad.filter((p) => open(p, hamlets)).length < 4) {
        if (random() < 0.5) tufts(pen, middle, 20, 6, random);
        else if (random() < 0.4) tree(pen, middle, between(random, 3, 5), random);
        continue;
      }
      const roll = random();
      if (roll < 0.14) {
        copse(pen, middle, 26, random);
        continue;
      }
      const inset = quad.map((p) => lerp(p, middle, 0.06));
      if (roll < 0.88) pen.shape(`field${Math.floor(random() * 4)}` as "field0", inset);
      else tufts(pen, middle, 26, 10, random);
      pen.line("hedge", [...inset, inset[0]]);
      if (random() < 0.3) tree(pen, quad[Math.floor(random() * 4)], between(random, 3, 5), random);
    }
  }
}

function copse(pen: Pen, at: Point, spread: number, random: Random) {
  const count = 6 + Math.floor(random() * 9);
  for (let i = 0; i < count; i++) {
    tree(
      pen,
      add(at, along(random() * Math.PI * 2), spread * Math.sqrt(random())),
      between(random, 3.5, 6.5),
      random
    );
  }
}

/**
 * Hills as a draughtsman draws them: a cluster of rounded humps, each an inked outline with strokes
 * shading the side away from the light, the farther ones smaller.
 */
function hill(pen: Pen, at: Point, r: number, random: Random) {
  const humps = Array.from({ length: 3 + Math.floor(random() * 3) }, (_, i) => {
    const w = r * between(random, 0.55, 0.95) * (i === 0 ? 1.2 : 1);
    return {
      c: add(at, { x: between(random, -0.7, 0.7) * r, y: between(random, -0.5, 0.5) * r }),
      w,
      h: w * between(random, 0.32, 0.45),
    };
  }).sort((a, b) => a.c.y - b.c.y);
  const top = (hump: (typeof humps)[number], x: number) =>
    hump.c.y -
    hump.h * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - hump.c.x) / hump.w + 0.5))) ** 0.8;
  humps.forEach((hump, i) => {
    const { c, w } = hump;
    // what a hump in front hides of this one
    const hidden = (p: Point) =>
      humps
        .slice(i + 1)
        .some(
          (front) =>
            Math.abs(p.x - front.c.x) < front.w / 2 && p.y > top(front, p.x) && p.y < front.c.y + 2
        );
    const outline = Array.from({ length: 17 }, (_, k) => ({
      x: c.x - w / 2 + (w * k) / 16,
      y: top(hump, c.x - w / 2 + (w * k) / 16),
    }));
    pen.shape("hillFace", [
      ...outline,
      { x: c.x + w / 2, y: c.y + 1 },
      { x: c.x - w / 2, y: c.y + 1 },
    ]);
    let run: Point[] = [];
    for (const p of outline) {
      if (hidden(p)) {
        pen.line("hillLine", run);
        run = [];
      } else run.push(p);
    }
    pen.line("hillLine", run);
    for (let x = c.x + w * 0.02; x < c.x + w * 0.47; x += 1.6) {
      const p = { x, y: top(hump, x) + 1 };
      const foot = { x: x - 1.5, y: c.y - (c.y - p.y) * between(random, 0, 0.35) };
      if (!hidden(p) && !hidden(foot)) pen.line("hachure", [p, foot]);
    }
  });
}

/** Grass tufts on rough ground. */
function tufts(pen: Pen, at: Point, spread: number, count: number, random: Random) {
  for (let i = 0; i < count; i++) {
    const p = add(at, along(random() * Math.PI * 2), spread * Math.sqrt(random()));
    for (const lean of [-1, 0, 1]) {
      pen.line("hachure", [
        add(p, { x: lean * 0.8, y: 0 }),
        add(p, { x: lean * 2 + between(random, -0.3, 0.3), y: -between(random, 2.2, 3.6) }),
      ]);
    }
    pen.line("hachure", [add(p, { x: -2.6, y: 0.4 }), add(p, { x: 2.6, y: 0.4 })]);
  }
}

function marsh(pen: Pen, random: Random) {
  for (let i = 0; i < 46; i++) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    const at = {
      x: MARSH.at.x + Math.cos(angle) * MARSH.rx * reach,
      y: MARSH.at.y + Math.sin(angle) * MARSH.ry * reach,
    };
    if (riverDistance(at) < RIVER_HALF + 6) continue;
    pen.line("marsh", [add(at, { x: -3, y: 0 }), add(at, { x: 3, y: 0 })]);
    for (const lean of [-0.5, 0, 0.5])
      pen.line("marsh", [add(at, { x: lean * 1.5, y: -0.5 }), add(at, { x: lean * 3, y: -4.5 })]);
    if (random() < 0.15)
      pen.shape(
        "pool",
        Array.from({ length: 10 }, (_, k) =>
          add(at, { x: Math.cos(k * 0.63) * 6, y: Math.sin(k * 0.63) * 2.4 + 4 })
        )
      );
  }
}

/** Dirt roads: a pale way with ruts drawn along it. */
function tracks(pen: Pen, lines: Point[][]) {
  for (const line of lines) {
    pen.line("track", line);
    for (const side of [1, -1]) {
      pen.line(
        "trackEdge",
        line.map((p, i) => {
          const q = line[Math.min(i + 1, line.length - 1)];
          const o = line[Math.max(i - 1, 0)];
          const angle = Math.atan2(q.y - o.y, q.x - o.x);
          return add(p, along(angle + Math.PI / 2), side * 3.2);
        })
      );
    }
  }
}

export function drawCountryside(pen: Pen, hamlets: Point[], random = seeded(808)) {
  const lines = TRACKS.map((track) => smooth(track, 5));
  fields(pen, random, hamlets, lines);
  HILLS.forEach((h) => hill(pen, h.at, h.r, random));
  marsh(pen, random);
  tracks(pen, lines);
  // lone trees by the roads
  for (const line of lines) {
    for (let i = 4; i < line.length; i += 7 + Math.floor(random() * 9)) {
      const side = random() < 0.5 ? 1 : -1;
      const p = add(line[i], { x: 0, y: side * 9 }, 1);
      if (wallDistance(p) > 1.1 && random() < 0.6) tree(pen, p, between(random, 3, 5), random);
    }
  }
}
