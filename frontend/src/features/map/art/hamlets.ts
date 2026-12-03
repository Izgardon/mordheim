/**
 * The settlements outside the walls, each a cluster of houses on its mound: Sigmar Haven round its
 * shrine past the River Gate, Brigandsburg behind its palisade past the East Gate, Cutthroat's Den,
 * a robbers' huddle round a fire beyond the West Gate, and Black Pit Settlement, the wyrdstone
 * diggers' shacks and spoil heaps below the south wall. Their houses face the roads through them.
 */
import type { Point } from "../map-geometry";
import { drawHouses } from "./buildings";
import { add, along, blob, box, cone, lerp, roof, shadow, tree } from "./forms";
import { HAMLETS, RIVER_HALF, riverDistance, wallDistance } from "./geography";
import { FootprintGrid } from "./grid";
import type { House } from "./houses";
import type { Pen } from "./pen";
import { between, seeded, type Random } from "./random";

function houses(centre: Point, road: Point[], random: Random, ruined: number, reach = 52): House[] {
  const placed = new FootprintGrid();
  const out: House[] = [];
  // the hamlet's own landmark keeps the middle
  placed.add(box(centre, 22, 22, 0));
  const nearby = road
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => Math.hypot(p.x - centre.x, p.y - centre.y) < reach);
  for (let tries = 0; tries < 300 && out.length < 24; tries++) {
    const w = between(random, 7, 11);
    const d = between(random, 6, 9);
    let c: Point;
    let angle: number;
    if (nearby.length && random() < 0.55) {
      // along the road, facing it
      const { p, i } = nearby[Math.floor(random() * nearby.length)];
      const next = road[Math.min(i + 1, road.length - 1)];
      const before = road[Math.max(i - 1, 0)];
      angle = Math.atan2(next.y - before.y, next.x - before.x);
      const side = random() < 0.5 ? 1 : -1;
      c = add(
        p,
        along(angle + (side * Math.PI) / 2),
        5 + d / 2 + random() * (random() < 0.4 ? 14 : 1)
      );
    } else {
      // round the middle, facing it
      const turn = random() * Math.PI * 2;
      c = add(centre, along(turn), between(random, 16, reach));
      angle = turn + Math.PI / 2 + between(random, -0.2, 0.2);
    }
    if (road.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 4 + d / 2)) continue;
    const corners = box(c, w, d, angle);
    const far = Math.hypot(c.x - centre.x, c.y - centre.y) > reach + 4;
    if (riverDistance(c) < RIVER_HALF + 10 || far || wallDistance(c) < 1.08) continue;
    if (!placed.fits(corners, 1.2)) continue;
    placed.add(corners);
    const roll = random();
    out.push({
      c,
      w,
      d,
      angle,
      height: between(random, 2.5, 4),
      gableOn: random() < 0.3,
      hip: false,
      state: roll < ruined * 0.5 ? "ruin" : roll < ruined ? "holed" : "whole",
      burnt: random() < ruined * 0.4,
    });
  }
  return out;
}

/** Sigmar Haven's shrine: a little chapel with its bell tower. */
function chapel(pen: Pen, at: Point) {
  shadow(pen, box(at, 18, 9, -0.5), 6);
  roof(pen, at, 18, 9, -0.5, "gable", "slate");
  const tower = add(at, along(-0.5), -11);
  shadow(pen, box(tower, 6, 6, -0.5), 14);
  roof(pen, tower, 6, 6, -0.5, "pyramid", "slate");
}

/** Brigandsburg's palisade: a ring of stakes, open where the road runs through. */
function palisade(pen: Pen, centre: Point, road: Point[], random: Random) {
  for (let i = 0; i < 120; i++) {
    const angle = (i / 120) * Math.PI * 2;
    const at = { x: centre.x + Math.cos(angle) * 60, y: centre.y + Math.sin(angle) * 50 };
    if (road.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 7)) continue;
    pen.circle("ink", at, 0.9 + random() * 0.4);
  }
  // a watchtower of logs by the gap
  const tower = { x: centre.x - 58, y: centre.y - 14 };
  shadow(pen, box(tower, 7, 7, 0.2), 12);
  roof(pen, tower, 7, 7, 0.2, "pyramid", "roof");
  cone(pen, { x: centre.x + 10, y: centre.y + 4 }, 4, "roof", 8);
}

/** The rise a hamlet stands on: a low mound, hatched down its shaded side. */
function mound(pen: Pen, centre: Point, r: number, random: Random) {
  const rim = blob(centre, r, random, 0.18, 26).map((p) => ({
    x: p.x,
    y: centre.y + (p.y - centre.y) * 0.8,
  }));
  pen.shape("hillFace", rim);
  rim.forEach((p, i) => {
    const angle = Math.atan2(p.y - centre.y, p.x - centre.x);
    const shaded = Math.cos(angle - 0.68) > -0.1;
    for (let k = 0; k < (shaded ? 3 : 1); k++) {
      const from = lerp(p, rim[(i + 1) % rim.length], k / 3);
      pen.line("hachure", [from, add(from, along(angle), between(random, 3, shaded ? 9 : 5))]);
    }
  });
}

/** A fire pit with its stones, in a trodden yard. */
function firePit(pen: Pen, at: Point, random: Random) {
  pen.shape("floor", blob(at, 9, random, 0.3, 12));
  for (let i = 0; i < 8; i++) pen.circle("rock", add(at, along((i / 8) * Math.PI * 2), 3.4), 1.1);
  pen.circle("charFloor", at, 2.2);
}

/** A spoil heap: a cone of dug earth, hatched, a glint of wyrdstone in it. */
function spoilHeap(pen: Pen, at: Point, r: number, random: Random) {
  pen.shape("hillFace", blob(at, r, random, 0.25, 12));
  // hatched down its side away from the light
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    if (Math.cos(angle - 0.68) < 0) continue;
    pen.line("hachure", [add(at, along(angle), r * 0.35), add(at, along(angle), r * 0.95)]);
  }
  pen.line("hillLine", blob(at, r, random, 0.2, 10).slice(0, 7));
  pen.shape("glint", [
    add(at, { x: 0, y: -1.6 }),
    add(at, { x: 1, y: 0 }),
    add(at, { x: 0, y: 1.6 }),
    add(at, { x: -1, y: 0 }),
  ]);
}

export function drawHamlets(pen: Pen, roads: Point[][], random = seeded(2024)) {
  const [haven, burg, den, pit] = HAMLETS;
  const roadBy = (p: Point) =>
    roads.find((road) => road.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 10)) ?? [p];
  mound(pen, haven, 64, random);
  mound(pen, burg, 70, random);
  mound(pen, den, 44, random);
  mound(pen, pit, 40, random);
  const all = [
    ...houses(haven, roadBy(haven), random, 0.15),
    ...houses(burg, roadBy(burg), random, 0.45),
    ...houses(den, roadBy(den), random, 0.35, 40),
    ...houses(pit, roadBy(pit), random, 0.5, 36),
  ];
  chapel(pen, haven);
  palisade(pen, burg, roadBy(burg), random);
  firePit(pen, den, random);
  spoilHeap(pen, add(pit, { x: -26, y: 8 }), 9, random);
  spoilHeap(pen, add(pit, { x: 28, y: 4 }), 7, random);
  drawHouses(pen, all, [], random);
  for (let i = 0; i < 6; i++)
    tree(pen, add(haven, along(random() * Math.PI * 2), 45 + random() * 20), 4, random);
  for (let i = 0; i < 4; i++)
    tree(pen, add(den, along(random() * Math.PI * 2), 34 + random() * 12), 4, random);
}
