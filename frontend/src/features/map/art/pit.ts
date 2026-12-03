/**
 * The Pit, where the comet struck: a crater stepped down in rough terraces, hatched down their
 * slopes (thickest on the side the light can't reach), cracks running out through the ground,
 * a field of debris and soot about it, and a few glints of wyrdstone at the bottom.
 */
import type { Point } from "../map-geometry";
import { add, along, blob, rubble } from "./forms";
import { PIT } from "./geography";
import type { Pen } from "./pen";
import { between, seeded, type Random } from "./random";

const TERRACES = [
  { r: 92, ink: "crater1" },
  { r: 72, ink: "crater2" },
  { r: 53, ink: "crater3" },
  { r: 33, ink: "crater4" },
] as const;

/** A crack running out from the rim, zig-zagging, now and then forking. */
function crack(pen: Pen, from: Point, angle: number, length: number, random: Random, depth = 0) {
  const points = [from];
  let at = from;
  for (let walked = 0; walked < length; walked += 6) {
    angle += (random() - 0.5) * 0.7;
    at = add(at, along(angle), between(random, 4, 8));
    points.push(at);
    if (depth < 1 && walked > 20 && random() < 0.08)
      crack(pen, at, angle + (random() < 0.5 ? 0.7 : -0.7), length * 0.4, random, depth + 1);
  }
  const half = Math.ceil(points.length / 2);
  pen.line(depth ? "line" : "lineBold", points.slice(0, half + 1));
  pen.line("line", points.slice(half));
}

export function drawPit(pen: Pen, random = seeded(666)) {
  const rings = TERRACES.map(({ r, ink }) => ({ ink, r, edge: blob(PIT, r, random, 0.14, 44) }));
  for (const { ink, edge } of rings) pen.shape(ink, edge);
  // hachures down each terrace, from its lip towards the next ring in
  rings.forEach(({ r, edge }, i) => {
    const next = rings[i + 1]?.r ?? 10;
    edge.forEach((lip, k) => {
      const angle = (k / edge.length) * Math.PI * 2;
      const towards = along(Math.atan2(PIT.y - lip.y, PIT.x - lip.x));
      // the slope under the north-western rim faces away from the light
      const shaded = Math.cos(angle - 3.73) > 0;
      const strokes = shaded ? 3 : 1;
      for (let s = 0; s < strokes; s++) {
        const from = add(add(lip, along(angle + Math.PI / 2), (s - 1) * 2.2), towards, 0.8);
        pen.line("line", [
          from,
          add(from, towards, (r - next) * between(random, 0.35, shaded ? 0.75 : 0.45)),
        ]);
      }
    });
  });
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + random() * 0.4;
    crack(pen, add(PIT, along(angle), 90), angle, between(random, 50, 140), random);
  }
  // debris thrown out, and soot
  for (let i = 0; i < 70; i++) {
    const at = add(PIT, along(random() * Math.PI * 2), between(random, 60, 150));
    rubble(pen, at, 4, 2, random);
  }
  for (let i = 0; i < 10; i++) {
    const at = add(PIT, along(random() * Math.PI * 2), between(random, 0, 30));
    const size = between(random, 1.2, 2.8);
    const turn = random() * Math.PI;
    pen.shape(
      "glint",
      [0, 1, 2, 3].map((k) => add(at, along(turn + (k * Math.PI) / 2), k % 2 ? size * 0.45 : size))
    );
  }
}
