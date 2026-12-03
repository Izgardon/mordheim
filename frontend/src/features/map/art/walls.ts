/**
 * The city wall: a thick double-lined curtain with a wall-walk and its crenellations, round towers
 * with conical roofs, gatehouses over the roads with their arches, the water gate where the Stir
 * comes in, and two stretches broken down into rubble.
 */
import type { Point } from "../map-geometry";
import { add, along, blob, box, cone, roof, rubble, shadow } from "./forms";
import { GATES, PIT, RIVER_HALF, riverDistance, wallAngle, wallPoint } from "./geography";
import type { Pen } from "./pen";
import { gateOnWall } from "./places";
import { between, seeded, type Random } from "./random";

const SAMPLES = 600;
const HALF = 6;

/** Where the wall has fallen: around a direction from the middle (radians), so wide. */
export const BREACHES = [
  { angle: wallAngle(PIT) + 0.06, width: 0.05 },
  { angle: -2.62, width: 0.04 },
];
const LAND_GATES = ["West Gate", "East Gate", "South Gate"];

const inBreach = (angle: number) =>
  BREACHES.some(
    (breach) =>
      Math.abs(Math.atan2(Math.sin(angle - breach.angle), Math.cos(angle - breach.angle))) <
      breach.width
  );

type WallPoint = { at: Point; normal: Point; angle: number };

function wallLine(random: Random): WallPoint[] {
  const points = Array.from({ length: SAMPLES }, (_, i) => {
    const angle = (i / SAMPLES) * Math.PI * 2;
    return { angle, at: wallPoint(angle) };
  });
  return points.map(({ angle, at }, i) => {
    const before = points[(i + SAMPLES - 1) % SAMPLES].at;
    const after = points[(i + 1) % SAMPLES].at;
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    // outwards: the tangent turned a quarter
    const normal = { x: (after.y - before.y) / length, y: -(after.x - before.x) / length };
    return { angle, normal, at: add(at, normal, (random() - 0.5) * 0.8) };
  });
}

/** The curtain wall, in runs between the breaches and the river. */
function curtain(pen: Pen, line: WallPoint[], random: Random) {
  const runs: WallPoint[][] = [[]];
  for (const point of line) {
    if (inBreach(point.angle) || riverDistance(point.at) < RIVER_HALF + 3) {
      if (runs[runs.length - 1].length) runs.push([]);
    } else runs[runs.length - 1].push(point);
  }
  // the run over angle 0 is split in two by the loop's start: join them
  if (runs.length > 1 && runs[0][0]?.angle === 0)
    runs[runs.length - 1].push(...(runs.shift() ?? []));
  for (const run of runs.filter((r) => r.length > 1)) {
    const outer = run.map((p) => add(p.at, p.normal, HALF));
    const inner = run.map((p) => add(p.at, p.normal, -HALF));
    pen.shape("shadow", [...outer.map((p) => add(p, { x: 4, y: 3.2 })), ...[...outer].reverse()]);
    pen.shape("wallBody", [...outer, ...[...inner].reverse()]);
    pen.line(
      "line",
      run.map((p) => add(p.at, p.normal, -HALF * 0.35))
    );
    // merlons on the outer edge
    run.forEach((p, i) => {
      if (i % 2) return;
      const angle = Math.atan2(p.normal.y, p.normal.x) + Math.PI / 2;
      pen.shape("ink", box(add(p.at, p.normal, HALF - 1), 2.2, 1.9, angle));
    });
    // the broken ends of a run: the wall's last stones fallen outwards
    for (const end of [run[0], run[run.length - 1]]) {
      if (riverDistance(end.at) > RIVER_HALF + 8)
        rubble(pen, add(end.at, end.normal, 4), 9, 14, random);
    }
  }
}

function tower(pen: Pen, at: Point, r: number) {
  const ring = Array.from({ length: 14 }, (_, i) =>
    add(at, along((i / 14) * Math.PI * 2), r + 1.6)
  );
  shadow(pen, ring, 9);
  pen.shape("wallBody", ring);
  cone(pen, at, r);
}

/** A gatehouse over the road: a block across the wall, two round towers and its arch. */
function gatehouseAt(pen: Pen, at: Point) {
  const outward = along(wallAngle(at));
  const along_ = Math.atan2(outward.y, outward.x) + Math.PI / 2;
  const tangent = along(along_);
  shadow(pen, box(at, 22, 18, along_), 10);
  pen.shape("wallBody", box(at, 22, 18, along_));
  roof(pen, at, 18, 14, along_, "hip", "slate");
  tower(pen, add(at, tangent, 13), 6.5);
  tower(pen, add(at, tangent, -13), 6.5);
  // the arch on the outer face, the road running out of it
  const face = add(at, outward, 9);
  const arch = Array.from({ length: 9 }, (_, i) => add(face, along(along_ + (i / 8) * Math.PI), 4));
  pen.shape("ink", arch);
}

/** Where the Stir passes the wall: a tower on each bank and the chain between them. */
function waterGates(pen: Pen, line: WallPoint[]) {
  const wet = line.map((p) => riverDistance(p.at) < RIVER_HALF + 3);
  line.forEach((_, i) => {
    if (!wet[i] || wet[(i + SAMPLES - 1) % SAMPLES]) return;
    let end = i;
    while (wet[(end + 1) % SAMPLES]) end++;
    const first = line[(i + SAMPLES - 3) % SAMPLES].at;
    const last = line[(end + 3) % SAMPLES].at;
    const angle = Math.atan2(last.y - first.y, last.x - first.x);
    tower(pen, first, 8);
    tower(pen, last, 8);
    // the chain across, and the grating hung from it
    pen.line("lineBold", [first, last]);
    const span = Math.hypot(last.x - first.x, last.y - first.y);
    for (let t = 9; t < span - 8; t += 4)
      pen.shape("ink", box(add(first, along(angle), t), 1.4, 3, angle));
  });
}

/** A breach: a mound of the fallen wall across the gap, spilling outwards, strewn with stones. */
function breach(pen: Pen, angle: number, random: Random) {
  const at = wallPoint(angle);
  const outward = along(wallAngle(at));
  const mound = blob(add(at, outward, 5), 22, random, 0.5, 18).map((p) => ({
    x: p.x,
    y: at.y + (p.y - at.y) * 0.75,
  }));
  pen.shape("floor", mound);
  pen.line("line", [...mound, mound[0]]);
  for (let i = 0; i < 7; i++) {
    const stone = add(
      add(at, outward, between(random, -6, 18)),
      along(random() * 6.3),
      between(random, 0, 14)
    );
    pen.shape(
      "wallBody",
      box(stone, between(random, 2.5, 4.5), between(random, 2, 3.5), random() * 3)
    );
  }
  rubble(pen, add(at, outward, 6), 22, 40, random);
}

export function drawWalls(pen: Pen, random = seeded(7)) {
  const line = wallLine(random);
  BREACHES.forEach((b) => breach(pen, b.angle, random));
  curtain(pen, line, random);
  const gates = LAND_GATES.map((name) => gateOnWall(GATES[name]));
  for (let i = 0; i < 30; i++) {
    const angle = (i / 30) * Math.PI * 2 + 0.05;
    const at = wallPoint(angle);
    if (inBreach(angle) || riverDistance(at) < RIVER_HALF + 14) continue;
    if (gates.some((gate) => Math.hypot(gate.x - at.x, gate.y - at.y) < 40)) continue;
    tower(pen, at, 9);
  }
  gates.forEach((gate) => gatehouseAt(pen, gate));
  // the river gate's road comes in through a gate on the east bank, by the water gate
  gatehouseAt(pen, gateOnWall({ x: 905, y: 126 }));
  waterGates(pen, line);
}
