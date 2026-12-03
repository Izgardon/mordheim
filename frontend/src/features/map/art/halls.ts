/**
 * The great buildings, each drawn small at its district: the Temple of Sigmar, Count Steinhardt's
 * Palace, City Hall, the Great Library, Sage's Hall, the Raven Barracks, the Gaol and the Clock
 * Tower. Roofed in slate, casting long shadows where they stand tall.
 */
import type { Point } from "../map-geometry";
import { add, along, blob, box, cone, hall, roof, shadow, tree } from "./forms";
import type { Pen } from "./pen";
import { PLACES } from "./places";
import type { Random } from "./random";

const at = (p: Point, x: number, y: number) => ({ x: p.x + x, y: p.y + y });

/** A cathedral: nave, transepts, a rounded apse to the east and a spire over the west door. */
function templeOfSigmar(pen: Pen, random: Random) {
  const c = PLACES.temple;
  pen.shape("paving", blob(at(c, -38, 2), 16, random, 0.15, 18));
  hall(pen, c, 54, 17, 0, 16);
  hall(pen, at(c, 10, 0), 40, 15, Math.PI / 2, 16);
  shadow(pen, box(at(c, 31, 0), 10, 17, 0), 14);
  cone(pen, at(c, 27, 0), 8.5, "slate", 6, -Math.PI / 2, Math.PI);
  // buttresses down the nave
  for (let x = -18; x <= 22; x += 7) {
    if (Math.abs(x - 10) < 9) continue;
    for (const side of [-1, 1]) pen.shape("wallBody", box(at(c, x, side * 10), 2, 3.2, 0));
  }
  hall(pen, at(c, -31, 0), 13, 13, 0, 44, "pyramid");
  pen.circle("ink", at(c, -31, 0), 1);
}

/** A palace of four wings round a courtyard, towers at its corners and a formal garden. */
function palace(pen: Pen, random: Random) {
  const c = PLACES.palace;
  const garden = box(at(c, 40, 0), 24, 46, 0);
  pen.shape("garden", garden);
  pen.line("hedge", [...garden, garden[0]]);
  pen.shape("paving", box(at(c, 40, 0), 24, 3, 0));
  pen.shape("paving", box(at(c, 40, 0), 3, 46, 0));
  for (const [x, y] of [
    [33, -14],
    [47, -14],
    [33, 14],
    [47, 14],
  ])
    tree(pen, at(c, x, y), 3, random);
  pen.shape("paving", box(c, 32, 22, 0));
  pen.circle("pool", c, 3);
  hall(pen, at(c, 0, -16), 54, 10, 0, 11, "hip");
  hall(pen, at(c, 0, 16), 54, 10, 0, 11, "hip");
  hall(pen, at(c, -22, 0), 22, 10, Math.PI / 2, 11);
  hall(pen, at(c, 22, 0), 22, 10, Math.PI / 2, 11);
  for (const [x, y] of [
    [-27, -21],
    [27, -21],
    [-27, 21],
    [27, 21],
  ]) {
    shadow(pen, box(at(c, x, y), 10, 10, 0), 18);
    cone(pen, at(c, x, y), 5.5);
  }
}

/** City Hall: a long hall with its bell tower on the market road. */
function cityHall(pen: Pen) {
  const c = PLACES.cityHall;
  pen.shape("paving", box(at(c, 0, 14), 34, 14, 0.08));
  hall(pen, at(c, 0, -4), 34, 16, 0.08, 12, "hip");
  hall(pen, at(c, -10, 10), 8, 8, 0.08, 30, "pyramid");
}

/** The Great Library: a domed rotunda between two long wings. */
function library(pen: Pen, random: Random) {
  const c = PLACES.library;
  pen.shape("garden", box(at(c, 0, 22), 36, 12, 0));
  for (const x of [-12, 0, 12]) tree(pen, at(c, x, 22), 3.2, random);
  hall(pen, at(c, -25, 0), 26, 13, 0, 12);
  hall(pen, at(c, 25, 0), 26, 13, 0, 12);
  const ring = Array.from({ length: 18 }, (_, i) => add(c, along((i / 18) * Math.PI * 2), 15));
  shadow(pen, ring, 18);
  pen.shape("wallBody", ring);
  cone(pen, c, 13, "slate", 16);
  pen.circle("wallBody", c, 3);
  pen.shape("paving", box(at(c, 0, 17), 10, 5, 0));
}

/** Sage's Hall: a scholar's house with its observatory dome. */
function sagesHall(pen: Pen) {
  const c = PLACES.sages;
  hall(pen, at(c, -6, -8), 24, 13, -0.3, 11);
  const dome = at(c, 13, 6);
  const ring = Array.from({ length: 14 }, (_, i) => add(dome, along((i / 14) * Math.PI * 2), 8.5));
  shadow(pen, ring, 14);
  pen.shape("wallBody", ring);
  cone(pen, dome, 7, "slate", 12);
  pen.line("lineBold", [add(dome, along(-0.9), -6), add(dome, along(-0.9), 6)]);
}

/** The Raven Barracks: long blocks round a parade ground, a gate tower and a flagstaff. */
function barracks(pen: Pen) {
  const c = PLACES.barracks;
  const angle = 0.06;
  pen.shape("paving", box(c, 44, 30, angle));
  hall(pen, add(c, along(angle + Math.PI / 2), -21), 60, 10, angle, 9, "gable", "roof");
  hall(pen, add(c, along(angle), -28), 32, 9, angle + Math.PI / 2, 9, "gable", "roof");
  hall(pen, add(c, along(angle), 28), 32, 9, angle + Math.PI / 2, 9, "gable", "roof");
  hall(pen, add(c, along(angle + Math.PI / 2), 20), 10, 10, angle, 22, "pyramid");
  for (let x = -16; x <= 16; x += 8)
    pen.circle("ink", add(add(c, along(angle), x), along(angle + Math.PI / 2), -6), 0.7);
}

/** The Gaol: thick walls round a yard, the cells in rows within, a round tower at a corner. */
function gaol(pen: Pen) {
  const c = PLACES.gaol;
  const angle = -0.15;
  shadow(pen, box(c, 42, 34, angle), 10);
  pen.shape("wallBody", box(c, 42, 34, angle));
  pen.shape("paving", box(c, 18, 12, angle));
  for (const [x, y, w, d, turn] of [
    [0, -12, 42, 10, 0],
    [0, 12, 42, 10, 0],
    [-16, 0, 14, 10, Math.PI / 2],
    [16, 0, 14, 10, Math.PI / 2],
  ]) {
    roof(
      pen,
      add(add(c, along(angle), x), along(angle + Math.PI / 2), y),
      w,
      d,
      angle + turn,
      "hip",
      "slate"
    );
  }
  for (let x = -8; x <= 8; x += 4) {
    for (const y of [-7.5, 7.5])
      pen.shape(
        "ink",
        box(add(add(c, along(angle), x), along(angle + Math.PI / 2), y), 1.6, 1.2, angle)
      );
  }
  const corner = add(add(c, along(angle), 22), along(angle + Math.PI / 2), -18);
  shadow(pen, box(corner, 12, 12, 0), 20);
  cone(pen, corner, 6.5);
}

/** The Clock Tower: tall and square on its own small square, its dial facing south. */
function clockTower(pen: Pen, random: Random) {
  const c = PLACES.clock;
  pen.shape("paving", blob(c, 24, random, 0.15, 18));
  hall(pen, c, 15, 15, 0, 50, "pyramid");
  const dial = at(c, 0, 12);
  pen.circle("wallBody", dial, 4.2);
  pen.circle("ink", dial, 0.7);
  pen.line("line", [dial, at(dial, 0, -3.2)]);
  pen.line("line", [dial, at(dial, 2.2, 0.8)]);
  for (let i = 0; i < 12; i++) {
    const tick = along((i / 12) * Math.PI * 2);
    pen.line("line", [add(dial, tick, 3.2), add(dial, tick, 4)]);
  }
}

/** The Dwarven District's hall: a squat, buttressed forge-hall, its great chimney and the anvil's yard. */
function dwarfHall(pen: Pen, random: Random) {
  const c = PLACES.dwarves;
  const angle = Math.PI / 2 + 0.08;
  pen.shape("paving", blob(add(c, along(angle + Math.PI / 2), -17), 12, random, 0.15, 14));
  hall(pen, c, 30, 18, angle, 9, "hip");
  for (const [x, y] of [
    [-15, -9],
    [15, -9],
    [-15, 9],
    [15, 9],
  ]) {
    const corner = add(add(c, along(angle), x), along(angle + Math.PI / 2), y);
    shadow(pen, box(corner, 6, 6, angle), 6);
    pen.shape("wallBody", box(corner, 6, 6, angle));
  }
  for (const x of [-6, 7]) {
    const stack = add(add(c, along(angle), x), along(angle + Math.PI / 2), 3);
    shadow(pen, box(stack, 5, 5, angle), 16);
    pen.shape("wallBody", box(stack, 5, 5, angle));
    pen.shape("ink", box(stack, 2.6, 2.6, angle));
  }
  const yard = add(c, along(angle + Math.PI / 2), -17);
  pen.shape("ink", [
    add(yard, { x: -2.6, y: -1 }),
    add(yard, { x: 2.6, y: -1 }),
    add(yard, { x: 1.4, y: 0.4 }),
    add(yard, { x: 1, y: 1.6 }),
    add(yard, { x: -1, y: 1.6 }),
    add(yard, { x: -1.4, y: 0.4 }),
  ]);
}

export function drawHalls(pen: Pen, random: Random) {
  dwarfHall(pen, random);
  templeOfSigmar(pen, random);
  palace(pen, random);
  cityHall(pen);
  library(pen, random);
  sagesHall(pen);
  barracks(pen);
  gaol(pen);
  clockTower(pen, random);
}
