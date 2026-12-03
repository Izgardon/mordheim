/**
 * What age has done to the paper, besides its edge: the paper's uneven tone, rings left by cups of
 * tea with their darker dried rims, a drip and a splash, foxing (small rust spots), the creases
 * where it was folded, and a few holes burned through near the edge. Drawn the same every time.
 */
import type { Point } from "../map-geometry";
import { add, along, blob } from "./forms";
import { between, seeded, type Random } from "./random";

const W = 1600;
const H = 1000;

const written = (points: Point[], closed = true) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;

/** Soft blotches of a darker and a lighter tone: the paper's mottling. */
export function mottling(random = seeded(31)) {
  const blotch = () =>
    written(blob({ x: random() * W, y: random() * H }, between(random, 50, 190), random, 0.5, 16));
  return {
    dark: Array.from({ length: 22 }, blotch).join(""),
    light: Array.from({ length: 14 }, blotch).join(""),
  };
}

export type TeaStain = { fill: string; rim: string; inner: string };

/** A ring a cup left: its wash, uneven, and the rim where it dried darker (and a second, fainter). */
function stain(at: Point, r: number, random: Random): TeaStain {
  const wash = [0, 1, 2].map(() =>
    written(
      blob(
        add(at, along(random() * 6.3), r * 0.15),
        r * between(random, 0.7, 0.95),
        random,
        0.25,
        22
      )
    )
  );
  const rim = blob(at, r, random, 0.08, 40);
  const open = Math.floor(random() * 40);
  const inner = blob(add(at, along(random() * 6.3), r * 0.04), r * 0.9, random, 0.06, 40);
  return {
    fill: wash.join(""),
    // a ring rarely closes: a short gap where the cup's foot lifted
    rim: written([...rim.slice(open), ...rim.slice(0, Math.max(0, open - 3))], false),
    inner: written(inner.slice(0, 26 + Math.floor(random() * 10)), false),
  };
}

/** The tea's marks: a few rings, one with a drip running from it, and a splash of drops. */
export function teaMarks(random = seeded(4242)) {
  const rings = [
    { x: 1235, y: 120, r: 46 },
    { x: 395, y: 905, r: 38 },
    { x: 1500, y: 470, r: 30 },
    { x: 690, y: 70, r: 26 },
    { x: 1050, y: 905, r: 34 },
  ].map(({ x, y, r }) => stain({ x, y }, r, random));
  // a drip running down from the second ring
  const drip: Point[] = [];
  for (let k = 0; k <= 12; k++)
    drip.push({ x: 395 + Math.sin(k * 0.7) * 1.5 + 3, y: 943 + k * 3.2 });
  const dripShape = [
    ...drip.map((p, k) => add(p, { x: -2.6 * (1 - k / 14), y: 0 })),
    ...[...drip].reverse().map((p, k) => add(p, { x: 2.6 * ((k + 1) / 14), y: 0 })),
  ];
  const drops = Array.from({ length: 16 }, () => {
    const at = add({ x: 1235, y: 120 }, along(random() * 6.3), between(random, 52, 95));
    return written(blob(at, between(random, 0.8, 3.4), random, 0.3, 8));
  });
  return { rings, splash: written(dripShape) + drops.join("") };
}

/** Foxing: small rust-brown spots, some alone, most in patches. */
export function foxing(random = seeded(5151)) {
  const spots: string[] = [];
  const patches = Array.from({ length: 9 }, () => ({ x: random() * W, y: random() * H }));
  for (let i = 0; i < 170; i++) {
    const patch = patches[i % patches.length];
    const at =
      i % 5 === 0
        ? { x: random() * W, y: random() * H }
        : add(patch, along(random() * 6.3), between(random, 0, 70));
    spots.push(written(blob(at, between(random, 0.6, i % 7 === 0 ? 3.6 : 1.8), random, 0.4, 7)));
  }
  return spots.join("");
}

/** The folds: a line across the sheet a little wavering, drawn as a dark crease beside a pale ridge. */
export function creases(random = seeded(616)) {
  const across = (from: Point, to: Point) =>
    Array.from({ length: 41 }, (_, k) => {
      const t = k / 40;
      return {
        x: from.x + (to.x - from.x) * t + (random() - 0.5) * 1.6,
        y: from.y + (to.y - from.y) * t + (random() - 0.5) * 1.6,
      };
    });
  const lines = [
    across({ x: 0, y: 497 }, { x: W, y: 509 }),
    across({ x: 803, y: 0 }, { x: 796, y: H }),
    across({ x: 1066, y: 0 }, { x: 1072, y: H }),
  ];
  return {
    dark: lines.map((line) => written(line, false)).join(""),
    light: lines
      .map((line) =>
        written(
          line.map((p) => add(p, { x: 1.2, y: 1.2 })),
          false
        )
      )
      .join(""),
  };
}

/** Holes burned through near the edge: each a ragged hole with its scorch about it. */
export function burnHoles(random = seeded(1212)) {
  return [
    { x: 58, y: 610, r: 7 },
    { x: 1548, y: 360, r: 9 },
    { x: 520, y: 962, r: 5 },
    { x: 1330, y: 44, r: 6 },
    { x: 44, y: 240, r: 4 },
  ].map(({ x, y, r }) => ({
    halo: written(blob({ x, y }, r * 2.6, random, 0.45, 14)),
    char: written(blob({ x, y }, r * 1.6, random, 0.4, 14)),
    hole: written(blob({ x, y }, r, random, 0.55, 12)),
  }));
}
