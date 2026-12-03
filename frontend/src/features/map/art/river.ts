/**
 * The river Stir: its banks hatched, the current drawn in broken lines and ripples, the quays and
 * jetties of Quayside with boats moored, Middle Bridge on its piers, and The Rock, a cliffed island
 * the river parts around. (MapArt lays the water itself as strokes of the river's path.)
 */
import type { Point } from "../map-geometry";
import { add, along, blob, box, cone, lerp, roof, rubble, shadow, tree } from "./forms";
import { ISLAND, RIVER_COURSE, RIVER_HALF, riverDistance, riverHeading } from "./geography";
import type { Pen } from "./pen";
import { PLACES } from "./places";
import { between, seeded, type Random } from "./random";

/** The river widens round The Rock: the pool's size about the island. */
export const POOL = { rx: ISLAND.rx + 22, ry: ISLAND.ry + 14 };

export function inWater(p: Point, margin = 0) {
  const dx = (p.x - ISLAND.x) / (POOL.rx + margin);
  const dy = (p.y - ISLAND.y) / (POOL.ry + margin);
  return riverDistance(p) < RIVER_HALF + margin || dx * dx + dy * dy < 1;
}

/** The course resampled every `step` pixels, each point with the way downstream. */
function course(step: number) {
  const out: { at: Point; heading: Point }[] = [];
  for (let i = 1; i < RIVER_COURSE.length; i++) {
    const a = RIVER_COURSE[i - 1];
    const b = RIVER_COURSE[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const heading = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    for (let t = 0; t < length; t += step) out.push({ at: add(a, heading, t), heading });
  }
  return out;
}

/** Short strokes down each bank, as an engraver shades an embankment. */
function banks(pen: Pen, random: Random, bridge: { west: Point; east: Point }) {
  for (const { at, heading } of course(3)) {
    for (const side of [1, -1]) {
      const out = { x: -heading.y * side, y: heading.x * side };
      const from = add(at, out, RIVER_HALF + 1.5);
      if (inWater(from, 1) || Math.abs(from.y - bridge.west.y) < 10) continue;
      pen.line("line", [from, add(from, out, between(random, 2, side > 0 ? 6 : 4))]);
    }
  }
  // the pool's shore round The Rock
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2;
    const from = {
      x: ISLAND.x + Math.cos(angle) * (POOL.rx + 2),
      y: ISLAND.y + Math.sin(angle) * (POOL.ry + 2),
    };
    if (riverDistance(from) < RIVER_HALF + 2) continue;
    pen.line("line", [from, add(from, along(angle), between(random, 2, 5))]);
  }
}

/** The current: broken, wavering lines along the river, and rings where it meets the island. */
function current(pen: Pen, random: Random, bridge: { west: Point; east: Point }) {
  const points = course(2);
  for (const offset of [-17, -9, -2, 6, 13, 19]) {
    let run: Point[] = [];
    let left = between(random, 4, 30);
    let gap = false;
    const phase = random() * 6;
    points.forEach(({ at, heading }, i) => {
      const wave = Math.sin(i * 0.18 + phase) * 1.3;
      const p = add(at, { x: -heading.y, y: heading.x }, offset + wave);
      const blocked = inWaterBlocked(p, bridge);
      left -= 2;
      if (left <= 0 || blocked) {
        if (!gap && run.length > 2) pen.line("flow", run);
        run = [];
        gap = !gap || blocked;
        left = gap ? between(random, 10, 34) : between(random, 10, 40);
      } else if (!gap) run.push(p);
    });
  }
  for (const r of [8, 15]) {
    const ring = Array.from({ length: 40 }, (_, i) => {
      const angle = (i / 40) * Math.PI * 2;
      return {
        x: ISLAND.x + Math.cos(angle) * (ISLAND.rx + r),
        y: ISLAND.y + Math.sin(angle) * (ISLAND.ry + r * 0.7),
      };
    });
    pen.line(
      "flow",
      ring.filter((_, i) => i % 10 < 6)
    );
  }
}

function inWaterBlocked(p: Point, bridge: { west: Point; east: Point }) {
  const dx = (p.x - ISLAND.x) / (ISLAND.rx + 4);
  const dy = (p.y - ISLAND.y) / (ISLAND.ry + 4);
  return dx * dx + dy * dy < 1 || Math.abs(p.y - bridge.west.y) < 14;
}

/** A boat from above: a pointed hull, its thwarts, and a mast stepped in some. */
function boat(pen: Pen, at: Point, angle: number, length: number, random: Random) {
  const u = along(angle);
  const v = { x: -u.y, y: u.x };
  const beam = length * 0.32;
  const hull = Array.from({ length: 14 }, (_, i) => {
    const t = (i / 14) * Math.PI * 2;
    const width = beam * 0.5 * Math.abs(Math.sin(t)) ** 0.6 * Math.sign(Math.sin(t));
    return add(add(at, u, Math.cos(t) * length * 0.5), v, width);
  });
  pen.shape(
    "shadow",
    hull.map((p) => add(p, { x: 1.4, y: 1.1 }))
  );
  pen.shape("wood", hull);
  for (const t of [-0.22, 0.02, 0.24]) {
    const mid = add(at, u, t * length);
    pen.line("line", [add(mid, v, -beam * 0.38), add(mid, v, beam * 0.38)]);
  }
  if (random() < 0.5) pen.circle("ink", add(at, u, length * 0.1), 0.7);
}

/** A jetty out from the bank at `from` heading `angle`: planks on posts. */
function jetty(pen: Pen, from: Point, angle: number, length: number) {
  const c = add(from, along(angle), length / 2);
  pen.shape("shadow", box(add(c, { x: 1.5, y: 1.2 }), length, 3.6, angle));
  pen.shape("wood", box(c, length, 3.6, angle));
  for (let t = 1.6; t < length; t += 1.6) {
    const p = add(from, along(angle), t);
    pen.line("line", [
      add(p, along(angle + Math.PI / 2), 1.8),
      add(p, along(angle - Math.PI / 2), 1.8),
    ]);
  }
  for (const side of [1, -1])
    pen.circle(
      "ink",
      add(add(from, along(angle), length), along(angle + (side * Math.PI) / 2), 1.9),
      0.75
    );
}

/** Quayside: a stone quay along the east bank, jetties into the river, boats tied up. */
function quays(pen: Pen, random: Random) {
  const stretch = course(4).filter(({ at }) => Math.abs(at.y - PLACES.quayside.y) < 70);
  const bank = stretch.map(({ at, heading }) =>
    add(at, { x: -heading.y, y: heading.x }, -RIVER_HALF - 1)
  );
  pen.line("lineBold", bank);
  stretch.forEach(({ at, heading }, i) => {
    const out = { x: heading.y, y: -heading.x };
    const angle = Math.atan2(-out.y, -out.x);
    const from = add(at, out, RIVER_HALF + 1);
    if (i % 6 === 3 && Math.abs(at.y - PLACES.quayside.y) > 18) {
      const length = between(random, 12, 18);
      jetty(pen, from, angle, length);
      const side = random() < 0.5 ? 1 : -1;
      const moor = add(
        add(from, along(angle), length * 0.6),
        along(angle + (side * Math.PI) / 2),
        5.5
      );
      boat(pen, moor, Math.atan2(heading.y, heading.x), between(random, 11, 16), random);
    }
  });
  // boats out on the water and a landing by The Rock
  for (const [x, y, size] of [
    [771, 361, 13],
    [664, 640, 11],
    [697, 812, 14],
    [851, 205, 12],
  ]) {
    const at = { x, y };
    boat(
      pen,
      at,
      Math.atan2(riverHeading(at).y, riverHeading(at).x) + between(random, -0.3, 0.3),
      size,
      random
    );
  }
  jetty(pen, { x: 690, y: 706 }, Math.PI * 0.92, 9);
}

/** Middle Bridge: a stone deck with parapets on piers whose cutwaters face upstream. */
function middleBridge(pen: Pen, bridge: { west: Point; east: Point }) {
  const span = bridge.east.x - bridge.west.x;
  const c = lerp(bridge.west, bridge.east, 0.5);
  const upstream = { x: 0, y: -1 };
  for (const t of [0.3, 0.5, 0.7]) {
    const pier = { x: bridge.west.x + span * t, y: c.y };
    const point = add(pier, upstream, 14);
    const back = add(pier, upstream, -13);
    pen.shape("wallBody", [
      add(pier, { x: -3.5, y: -6 }),
      point,
      add(pier, { x: 3.5, y: -6 }),
      add(back, { x: 3.5, y: -2 }),
      back,
      add(back, { x: -3.5, y: -2 }),
    ]);
  }
  pen.shape("shadow", box(add(c, { x: 3, y: 5 }), span, 16, 0));
  pen.shape("wallBody", box(c, span, 16, 0));
  for (const side of [-1, 1]) {
    pen.line("lineBold", [
      add(bridge.west, { x: 0, y: side * 6.3 }),
      add(bridge.east, { x: 0, y: side * 6.3 }),
    ]);
    for (const end of [bridge.west, bridge.east]) {
      pen.shape("wallBody", box(add(end, { x: 0, y: side * 8 }), 5, 5, 0));
    }
  }
  for (let x = bridge.west.x + 4; x < bridge.east.x - 2; x += 3.4) {
    pen.line("line", [
      { x, y: c.y - 5 },
      { x, y: c.y + 5 },
    ]);
  }
}

/** The Rock: a cliffed island, hatched down its edges, a broken watchtower and a few trees on it. */
function theRock(pen: Pen, random: Random) {
  const edge = Array.from({ length: 40 }, (_, i) => {
    const angle = (i / 40) * Math.PI * 2;
    const wobble = 1 + (random() - 0.5) * 0.12;
    return {
      x: ISLAND.x + Math.cos(angle) * ISLAND.rx * wobble,
      y: ISLAND.y + Math.sin(angle) * ISLAND.ry * wobble,
    };
  });
  pen.shape(
    "shadow",
    edge.map((p) => add(p, { x: 5, y: 4 }))
  );
  pen.shape("rock", edge);
  edge.forEach((p, i) => {
    const angle = (i / 40) * Math.PI * 2;
    const inward = along(angle + Math.PI);
    const shaded = Math.cos(angle - 0.68) > -0.2;
    for (let k = 0; k < (shaded ? 3 : 1); k++) {
      const from = lerp(p, edge[(i + 1) % 40], k / 3);
      pen.line("cliff", [from, add(from, inward, between(random, 3, shaded ? 9 : 5))]);
    }
  });
  for (let i = 0; i < 6; i++) {
    const angle = random() * Math.PI * 2;
    pen.shape(
      "rock",
      blob(add(ISLAND, along(angle), ISLAND.rx * 0.55), 2.5 + random() * 2.5, random, 0.4, 7)
    );
  }
  const keep = { x: ISLAND.x + 22, y: ISLAND.y - 12 };
  shadow(pen, box(keep, 12, 12, 0.3), 12);
  roof(pen, keep, 12, 12, 0.3, "pyramid", "slate");
  cone(pen, add(keep, { x: -13, y: 12 }), 4.5);
  rubble(pen, add(keep, { x: 4, y: 12 }), 6, 6, random);
  tree(pen, { x: ISLAND.x - 28, y: ISLAND.y + 10 }, 4.5, random);
  tree(pen, { x: ISLAND.x - 20, y: ISLAND.y - 18 }, 4, random);
}

export function drawRiver(pen: Pen, bridge: { west: Point; east: Point }, random = seeded(321)) {
  banks(pen, random, bridge);
  current(pen, random, bridge);
  quays(pen, random);
  middleBridge(pen, bridge);
  theRock(pen, random);
}
