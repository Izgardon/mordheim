/**
 * The houses as the pen draws them: a whole house is its shadow and its roof, lit and shaded, with
 * now and then a chimney; a holed one has lost part of its roof, its rafters showing over the open
 * floor; a ruin is its floor and broken walls in rubble. Burned ones are charred.
 */
import type { Point } from "../map-geometry";
import { add, along, box, lerp, roof, rubble, shadow, tree } from "./forms";
import type { House, Yard } from "./houses";
import type { Pen } from "./pen";
import { between, seeded, type Random } from "./random";

/** A wall from `a` to `b` broken into stubs, some fallen. */
function brokenWall(pen: Pen, a: Point, b: Point, random: Random) {
  const pieces = 2 + Math.floor(random() * 2);
  for (let i = 0; i < pieces; i++) {
    if (random() < 0.35) continue;
    const from = (i + random() * 0.25) / pieces;
    const to = (i + 1 - random() * 0.3) / pieces;
    pen.line("ruinWall", [lerp(a, b, from), lerp(a, b, to)]);
  }
}

function chimney(pen: Pen, house: House, random: Random) {
  const u = along(house.angle);
  const v = { x: -u.y, y: u.x };
  const at = add(
    add(house.c, u, between(random, -0.35, 0.35) * house.w),
    v,
    between(random, -0.25, 0.25) * house.d
  );
  pen.shape("ink", box(at, 1.5, 1.5, house.angle));
}

function roofOf(pen: Pen, house: House, c: Point, w: number) {
  const palette = house.burnt ? "burnt" : "roof";
  if (house.gableOn && !house.hip)
    roof(pen, c, house.d, w, house.angle + Math.PI / 2, "gable", palette);
  else roof(pen, c, w, house.d, house.angle, house.hip ? "hip" : "gable", palette);
}

function whole(pen: Pen, house: House, random: Random) {
  shadow(pen, box(house.c, house.w, house.d, house.angle), house.height);
  roofOf(pen, house, house.c, house.w);
  if (random() < 0.35) chimney(pen, house, random);
}

/** Part of the roof gone from one end: the rafters and the floor show there. */
function holed(pen: Pen, house: House, random: Random) {
  const footprint = box(house.c, house.w, house.d, house.angle);
  shadow(pen, footprint, house.height * 0.8);
  pen.shape(house.burnt ? "charFloor" : "floor", footprint);
  const kept = between(random, 0.4, 0.7);
  const end = random() < 0.5 ? 1 : -1;
  const u = along(house.angle);
  const roofed = add(house.c, u, (end * (house.w * (1 - kept))) / 2);
  roofOf(pen, { ...house, gableOn: false, hip: false }, roofed, house.w * kept);
  // the open end: rafters across it and its walls broken
  const [p0, p1, p2, p3] = footprint;
  const [a0, a1, b0, b1] = end > 0 ? [p0, p3, p1, p2] : [p1, p2, p0, p3];
  const edge = 1 - kept;
  for (let t = 0.15; t < edge; t += 0.22) {
    pen.line("line", [lerp(a0, b0, t + between(random, -0.04, 0.04)), lerp(a1, b1, t)]);
  }
  brokenWall(pen, a0, a1, random);
  brokenWall(pen, a0, lerp(a0, b0, edge), random);
  brokenWall(pen, a1, lerp(a1, b1, edge), random);
  rubble(pen, lerp(lerp(a0, a1, 0.5), lerp(b0, b1, 0.5), edge / 2), house.d * 0.4, 3, random);
}

function ruin(pen: Pen, house: House, random: Random) {
  const footprint = box(house.c, house.w, house.d, house.angle);
  shadow(pen, footprint, 1.2);
  pen.shape(house.burnt ? "charFloor" : "floor", footprint);
  footprint.forEach((corner, i) => brokenWall(pen, corner, footprint[(i + 1) % 4], random));
  // a wall standing inside, and rubble in and about it
  if (random() < 0.4)
    brokenWall(
      pen,
      lerp(footprint[0], footprint[1], 0.5),
      lerp(footprint[3], footprint[2], 0.5),
      random
    );
  rubble(pen, house.c, Math.max(house.w, house.d) * 0.7, 3 + Math.floor(random() * 4), random);
}

export function drawHouses(pen: Pen, houses: House[], yards: Yard[], random = seeded(5150)) {
  for (const house of houses) {
    if (house.state === "whole") whole(pen, house, random);
    else if (house.state === "holed") holed(pen, house, random);
    else ruin(pen, house, random);
  }
  for (const yard of yards) tree(pen, yard.c, yard.r, random);
}
