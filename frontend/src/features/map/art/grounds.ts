/**
 * The open places, each drawn small at its district: the Market Square and its stalls, the
 * Amphitheatre, the Cemetery and the Temple of Morr, the Statue of Count Gotthard, the Memorial
 * Gardens, the gallows of Executioner's Square, the Little Moot's stones and the small squares of
 * the Merchants' Quarter and Fence Alley.
 */
import type { Point } from "../map-geometry";
import { add, along, blob, box, cone, hall, lerp, rubble, shadow, tree } from "./forms";
import type { Pen } from "./pen";
import { PLACES } from "./places";
import { between, type Random } from "./random";

const at = (p: Point, x: number, y: number) => ({ x: p.x + x, y: p.y + y });

function well(pen: Pen, c: Point, r = 3) {
  pen.circle("wallBody", c, r + 1.3);
  pen.circle("pool", c, r);
}

/** The Market Square: paved, stalls under striped awnings in two rings, a well in the middle. */
function market(pen: Pen, random: Random) {
  const c = PLACES.market;
  pen.shape("paving", blob(c, 42, random, 0.16, 26));
  well(pen, c);
  for (const [ring, count] of [
    [22, 10],
    [33, 15],
  ]) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + ring;
      if (random() < 0.2) continue;
      const stall = add(c, along(angle), ring);
      const turn = angle + Math.PI / 2;
      shadow(pen, box(stall, 5, 3.6, turn), 2);
      pen.shape(random() < 0.5 ? "roofLit" : "roofMid", box(stall, 5, 3.6, turn));
      for (const t of [-1.2, 0, 1.2])
        pen.line("line", [
          add(add(stall, along(turn), t), along(angle), -1.8),
          add(add(stall, along(turn), t), along(angle), 1.8),
        ]);
    }
  }
}

/** The Amphitheatre: tiers of seats in an oval about a sandy arena, part of it fallen. */
function amphitheatre(pen: Pen, random: Random) {
  const c = PLACES.amphitheatre;
  const oval = (rx: number, ry: number, count = 48) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      return { x: c.x + Math.cos(angle) * rx, y: c.y + Math.sin(angle) * ry };
    });
  shadow(pen, oval(46, 36), 8);
  pen.shape("wallBody", oval(46, 36));
  pen.shape("sand", oval(22, 15));
  for (let k = 0; k < 6; k++)
    pen.line("line", [...oval(24 + k * 3.8, 17 + k * 3.2), oval(24 + k * 3.8, 17 + k * 3.2)[0]]);
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const from = { x: c.x + Math.cos(angle) * 23, y: c.y + Math.sin(angle) * 16 };
    const to = { x: c.x + Math.cos(angle) * 46, y: c.y + Math.sin(angle) * 36 };
    pen.line(i % 4 === 0 ? "lineBold" : "line", [from, to]);
  }
  // the arena's shade under its north-western tiers
  pen.shape("shadow", [...oval(22, 15, 24).slice(12, 21), at(c, -6, -3)]);
  // the fallen stretch
  for (let i = 0; i < 6; i++) {
    const angle = 0.35 + i * 0.12;
    rubble(pen, { x: c.x + Math.cos(angle) * 44, y: c.y + Math.sin(angle) * 34 }, 6, 6, random);
  }
}

/** The Cemetery behind its wall: rows of graves, yews, a path and a mausoleum. */
function cemetery(pen: Pen, random: Random) {
  const c = at(PLACES.cemetery, 8, -8);
  const angle = -0.62;
  const ground = box(c, 64, 42, angle);
  pen.shape("garden", ground);
  pen.line("lineBold", [...ground, ground[0]]);
  pen.shape("paving", box(c, 64, 4, angle));
  const u = along(angle);
  const v = along(angle + Math.PI / 2);
  for (let x = -27; x <= 27; x += 4.2) {
    for (const y of [-16, -11.5, -7, 7, 11.5, 16]) {
      if (random() < 0.12) continue;
      const grave = add(add(c, u, x + between(random, -0.6, 0.6)), v, y);
      if (random() < 0.4) {
        pen.line("line", [add(grave, v, -1.4), add(grave, v, 1.4)]);
        pen.line("line", [add(add(grave, v, -0.5), u, -0.9), add(add(grave, v, -0.5), u, 0.9)]);
      } else pen.shape("ink", box(grave, 1.2, 2.4, angle));
    }
  }
  for (const x of [-30, -10, 10, 30]) {
    tree(pen, add(add(c, u, x), v, -21), 3, random, true);
    tree(pen, add(add(c, u, x + 4), v, 21), 3, random, true);
  }
  hall(pen, add(c, u, 22), 8, 7, angle, 7, "pyramid");
}

/** The Temple of Morr: a dark-roofed temple with a pillared porch, cypresses at its door. */
function templeOfMorr(pen: Pen, random: Random) {
  const c = PLACES.morr;
  const angle = -0.2;
  hall(pen, c, 24, 14, angle, 11, "hip");
  const porch = add(c, along(angle - Math.PI / 2), 10);
  pen.shape("wallBody", box(porch, 16, 5, angle));
  for (let x = -6; x <= 6; x += 3) pen.circle("ink", add(porch, along(angle), x), 0.8);
  for (const side of [-1, 1])
    tree(
      pen,
      add(add(porch, along(angle), side * 11), along(angle - Math.PI / 2), 3),
      2.6,
      random,
      true
    );
}

/** The Statue of Count Gotthard: a rider on a plinth in a paved round. */
function statue(pen: Pen, random: Random) {
  const c = PLACES.statue;
  const round = blob(c, 26, random, 0.06, 28);
  pen.shape("paving", round);
  for (let i = 0; i < 12; i++)
    pen.line("line", [
      add(c, along((i / 12) * Math.PI * 2), 8),
      add(c, along((i / 12) * Math.PI * 2), 24),
    ]);
  const ring = blob(c, 16, random, 0, 28);
  pen.line("line", [...ring, ring[0]]);
  shadow(pen, box(c, 9, 9, 0.3), 16);
  pen.shape("wallBody", box(c, 9, 9, 0.3));
  pen.shape("wallBody", box(c, 6, 6, 0.3));
  // horse and rider, from above
  pen.shape("ink", [
    at(c, -3.6, 0.6),
    at(c, -1, -1.4),
    at(c, 2.6, -1.2),
    at(c, 3.6, 0.2),
    at(c, 1, 1.3),
    at(c, -2, 1.4),
  ]);
  pen.circle("ink", at(c, 0.4, -0.2), 1.3);
  for (let i = 0; i < 4; i++)
    pen.circle("ink", add(c, along(0.3 + (i * Math.PI) / 2 + Math.PI / 4), 19), 0.8);
}

/** The Memorial Gardens: hedged, crossed by gravel walks, trees round an obelisk. */
function gardens(pen: Pen, random: Random) {
  const c = PLACES.gardens;
  const angle = 0.1;
  const ground = box(c, 70, 54, angle);
  pen.shape("garden", ground);
  pen.line("hedge", [...ground, ground[0]]);
  const [p0, p1, p2, p3] = ground;
  for (const [a, b] of [
    [p0, p2],
    [p1, p3],
  ])
    pen.line("lineBold", [lerp(a, b, 0.04), lerp(a, b, 0.96)]);
  pen.shape("paving", blob(c, 9, random, 0, 16));
  for (let i = 0; i < 4; i++) {
    const bed = add(c, along(angle + (i * Math.PI) / 2), 20);
    pen.shape("field1", box(bed, 10, 6, angle + (i * Math.PI) / 2));
  }
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    const edge = t < 0.5 ? lerp(p0, p1, t * 2) : lerp(p3, p2, (t - 0.5) * 2);
    tree(pen, lerp(edge, c, 0.12), between(random, 3, 4.5), random);
  }
  shadow(pen, box(c, 3, 3, 0.7), 16);
  cone(pen, c, 2.4, "slate", 4, 0.7);
}

/** Executioner's Square: a scaffold with its gallows, the block, and the crowd's paving. */
function executioners(pen: Pen, random: Random) {
  const c = PLACES.executioner;
  pen.shape("paving", blob(c, 30, random, 0.16, 22));
  const stage = at(c, 10, -12);
  shadow(pen, box(stage, 16, 11, 0.2), 4);
  pen.shape("wood", box(stage, 16, 11, 0.2));
  for (let x = -6; x <= 6; x += 2)
    pen.line("line", [
      add(add(stage, along(0.2), x), along(1.77), -5.5),
      add(add(stage, along(0.2), x), along(1.77), 5.5),
    ]);
  const beamFrom = add(stage, along(0.2), -6);
  const beamTo = add(stage, along(0.2), 6);
  pen.line("lineBold", [beamFrom, beamTo]);
  for (const end of [beamFrom, beamTo]) pen.shape("ink", box(end, 1.8, 1.8, 0.2));
  for (const t of [0.3, 0.7])
    pen.circle("ink", add(lerp(beamFrom, beamTo, t), along(1.77), 1.6), 0.9);
  pen.shape("ink", box(at(c, -12, 10), 3, 2, 0.4));
}

/** The Little Moot: a green with a ring of standing stones and an old oak. */
function moot(pen: Pen, random: Random) {
  const c = PLACES.moot;
  pen.shape("garden", blob(c, 24, random, 0.2, 20));
  for (let i = 0; i < 9; i++) {
    const stone = add(c, along((i / 9) * Math.PI * 2), 14);
    shadow(pen, box(stone, 2.6, 2.6, i), 3);
    pen.shape("rock", blob(stone, 1.8, random, 0.4, 6));
  }
  tree(pen, at(c, 14, -14), 6, random);
}

export function drawGrounds(pen: Pen, random: Random) {
  market(pen, random);
  amphitheatre(pen, random);
  cemetery(pen, random);
  templeOfMorr(pen, random);
  statue(pen, random);
  gardens(pen, random);
  executioners(pen, random);
  moot(pen, random);
  pen.shape("paving", blob(PLACES.merchants, 20, random, 0.15, 18));
  well(pen, PLACES.merchants, 3.5);
  pen.shape("paving", blob(PLACES.fence, 11, random, 0.2, 12));
  well(pen, PLACES.fence, 2);
}
