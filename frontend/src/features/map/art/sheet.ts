/**
 * The sheet the city is drawn on, torn and burned at its edges (William, 3 Dec 2026: "burned and
 * ripped", then "detail i meant the edges of the map as well"): a fibrous, frayed tear at several
 * scales with deeper rips and a bite out of the bottom, a corner folded over, and the burn: an
 * uneven depth with charred tongues reaching in, a black rim at the tear, a thin ember-brown line
 * inside it and scorched paper fading inwards, with soot about it. Drawn the same every time.
 */
import type { Point } from "../map-geometry";
import { between, loopNoise, seeded, type Random } from "./random";

const W = 1600;
const H = 1000;
const PERIMETER = 2 * (W + H);
const STEP = 3;
const CORNER = 90;
/** The bottom edge's bite: where along the perimeter, and how wide and deep. */
const BITE = { at: W + H + 380, half: 85, size: 62 };
/** The folded corner, top right: the fold runs from `from` (on the top edge) to `to` (the right). */
export const FOLD = { from: { x: W - 128, y: -10 }, to: { x: W + 10, y: 112 } };

type Sample = { s: number; base: Point; normal: Point };

/** A point on the paper's edge (perimeter coordinate `s`, clockwise from the top left). */
function sampleAt(s: number): Sample {
  if (s < W) return { s, base: { x: s, y: 0 }, normal: { x: 0, y: 1 } };
  if (s < W + H) return { s, base: { x: W, y: s - W }, normal: { x: -1, y: 0 } };
  if (s < 2 * W + H) return { s, base: { x: 2 * W + H - s, y: H }, normal: { x: 0, y: -1 } };
  return { s, base: { x: 0, y: PERIMETER - s }, normal: { x: 1, y: 0 } };
}

/**
 * Inset from the paper's edge. Within a corner's square the edge runs round an arc instead, so a
 * corner is worn round, its tear carried on round it.
 */
function placed({ base, normal }: Sample, inset: number): Point {
  const cx = base.x < W / 2 ? CORNER : W - CORNER;
  const cy = base.y < H / 2 ? CORNER : H - CORNER;
  const inCorner =
    (base.x < CORNER || base.x > W - CORNER) && (base.y < CORNER || base.y > H - CORNER);
  if (!inCorner) return { x: base.x + normal.x * inset, y: base.y + normal.y * inset };
  const dx = base.x - cx;
  const dy = base.y - cy;
  const length = Math.hypot(dx, dy) || 1;
  // worn a little further in towards the corner's point
  const reach = Math.max(4, CORNER - inset - (14 * Math.min(Math.abs(dx), Math.abs(dy))) / length);
  return { x: cx + (dx / length) * reach, y: cy + (dy / length) * reach };
}

const loopGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % PERIMETER;
  return Math.min(d, PERIMETER - d);
};

/** Smooth swellings along the perimeter, each `size` at its middle. */
const bump = (s: number, list: { at: number; half: number; size: number }[]) =>
  list.reduce((sum, b) => {
    const d = loopGap(s, b.at) / b.half;
    return d < 1 ? sum + b.size * (1 - d * d) ** 2 : sum;
  }, 0);

const CORNERS = [0, W, W + H, 2 * W + H];

/** Where a rip may tear: away from the corners, the folded corner and the bite. */
const rippable = (s: number) =>
  CORNERS.every((corner) => loopGap(s, corner) > 150) && loopGap(s, BITE.at) > BITE.half + 30;

/** The torn edge's shape along the perimeter: its smooth line, the fray and rips on it, the burn's depth. */
function edgeShape(random: Random) {
  const coarse = loopNoise(random, PERIMETER, 420, 3);
  const middle = loopNoise(random, PERIMETER, 80, 3);
  const fray = loopNoise(random, PERIMETER, 14, 2);
  const burnSwell = loopNoise(random, PERIMETER, 240, 3);
  const tongueShape = loopNoise(random, PERIMETER, 40, 2);
  const rips: { at: number; left: number; right: number; depth: number }[] = [];
  while (rips.length < 14) {
    const at = random() * PERIMETER;
    const deep = rips.length < 4;
    if (rippable(at)) {
      rips.push({
        at,
        left: between(random, 5, deep ? 22 : 10),
        right: between(random, 5, deep ? 22 : 10),
        depth: deep ? between(random, 30, 55) : between(random, 8, 20),
      });
    }
  }
  const tongues = Array.from({ length: 22 }, () => ({
    at: random() * PERIMETER,
    half: between(random, 10, 45),
    size: between(random, 18, 80),
  }));
  /** How deep a rip tears in at `s` (0 outside every rip), its sides jagged. */
  const ripAt = (s: number) =>
    rips.reduce((sum, r) => {
      const signed = ((s - r.at + PERIMETER * 1.5) % PERIMETER) - PERIMETER / 2;
      const d = signed < 0 ? -signed / r.left : signed / r.right;
      return d < 1 ? sum + r.depth * (1 - d) ** 1.25 * (0.8 + random() * 0.4) : sum;
    }, 0);
  return {
    /** The paper's line before its fibres and rips. */
    smooth: (s: number) => Math.max(5, 19 + coarse(s) * 13 + middle(s) * 5) + bump(s, [BITE]),
    rip: ripAt,
    fray: (s: number) => fray(s) * 2.6 + random() * 2.8,
    burn: (s: number) => 26 + burnSwell(s) * 12 + bump(s, tongues) * (0.75 + tongueShape(s) * 0.5),
  };
}

/** The burn's colour and strength at a fraction of its depth: black at the tear, then ember, then scorch. */
function burnTone(depth: number) {
  if (depth >= 0.5) return { colour: "#8a5a24", opacity: 0.045 };
  if (depth >= 0.34) return { colour: "#94501d", opacity: 0.09 };
  if (depth >= 0.26) return { colour: "#6a3412", opacity: 0.2 };
  if (depth >= 0.18) return { colour: "#3a1c0a", opacity: 0.38 };
  return { colour: "#140a04", opacity: 0.55 };
}
const BANDS = [
  1, 0.9, 0.8, 0.7, 0.6, 0.52, 0.45, 0.39, 0.34, 0.3, 0.26, 0.22, 0.18, 0.14, 0.1, 0.07,
];

const onCornerSide = (p: Point) =>
  (FOLD.to.x - FOLD.from.x) * (p.y - FOLD.from.y) -
    (FOLD.to.y - FOLD.from.y) * (p.x - FOLD.from.x) <
  0;

function reflect(p: Point): Point {
  const dx = FOLD.to.x - FOLD.from.x;
  const dy = FOLD.to.y - FOLD.from.y;
  const t = ((p.x - FOLD.from.x) * dx + (p.y - FOLD.from.y) * dy) / (dx * dx + dy * dy);
  const foot = { x: FOLD.from.x + dx * t, y: FOLD.from.y + dy * t };
  return { x: 2 * foot.x - p.x, y: 2 * foot.y - p.y };
}

/** Where the segment from `a` to `b` crosses the fold. */
function onFold(a: Point, b: Point): Point {
  const side = (p: Point) =>
    (FOLD.to.x - FOLD.from.x) * (p.y - FOLD.from.y) -
    (FOLD.to.y - FOLD.from.y) * (p.x - FOLD.from.x);
  const t = side(a) / (side(a) - side(b));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const written = (points: Point[]) =>
  `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z`;

const runs = (list: { p: Point; ripped: boolean }[], ripped: boolean) => {
  const out: string[] = [];
  let run: Point[] = [];
  for (const { p, ripped: r } of [...list, list[0]]) {
    if (r === ripped) run.push(p);
    else {
      if (run.length > 1)
        out.push(`M${run.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join("L")}`);
      run = [];
    }
  }
  if (run.length > 1)
    out.push(`M${run.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join("L")}`);
  return out.join("");
};

export type SheetEdge = {
  /** The sheet's outline, its folded corner cut away. */
  edge: string;
  /** The paper's fibres just beyond the tear, paler than its face. */
  fringe: string;
  /** The black crust where the edge burned, and the bare line where it tore. */
  crust: string;
  tornLine: string;
  /** The flap folded over, lying on the sheet. */
  flap: string;
  /** The burn's bands: the paper from its edge in to each depth, each with its colour. */
  bands: { depth: number; d: string; colour: string; opacity: number }[];
  soot: string;
};

/** Every part of the sheet's edge, made from one seeded sequence. */
export function sheetEdge(random = seeded(99)): SheetEdge {
  const shape = edgeShape(random);
  const samples = Array.from({ length: Math.round(PERIMETER / STEP) }, (_, i) =>
    sampleAt(i * STEP)
  );
  const smooth = samples.map((sample) => shape.smooth(sample.s));
  const torn = samples.map((sample, i) => {
    const rip = shape.rip(sample.s);
    return { rip, inset: smooth[i] + shape.fray(sample.s) + rip };
  });
  const points = samples.map((sample, i) => placed(sample, torn[i].inset));
  const fibres = samples.map((sample, i) =>
    placed(
      sample,
      torn[i].inset - between(random, 0.3, torn[i].rip > 2 ? 3.8 : 1.8) * (i % 2 ? 1 : 0.4)
    )
  );

  // the folded corner: cut along the fold, and the cut-off part turned over onto the sheet
  const n = points.length;
  const first = points.findIndex(
    (p, i) => onCornerSide(p) && !onCornerSide(points[(i + n - 1) % n])
  );
  let last = first;
  while (onCornerSide(points[(last + 1) % n])) last++;
  const enter = onFold(points[(first + n - 1) % n], points[first]);
  const leave = onFold(points[last], points[(last + 1) % n]);
  const keep = <T>(list: T[], fold: T[]) => [
    ...list.slice(0, first),
    ...fold,
    ...list.slice(last + 1),
  ];
  const edgePoints = keep(points, [enter, leave]);
  const flap = [enter, ...points.slice(first, last + 1).map(reflect), leave];
  const ripped = keep(
    torn.map((t) => t.rip > 2),
    [false, false]
  ).map((r, i) => ({ p: edgePoints[i], ripped: r }));

  const bands = BANDS.map((depth) => {
    const wander = loopNoise(random, PERIMETER, 28, 3);
    const inner = samples
      .filter((_, i) => i % 2 === 0)
      .map((sample) =>
        placed(
          sample,
          shape.smooth(sample.s) +
            shape.burn(sample.s) * depth * (1 + wander(sample.s) * 0.4) +
            wander(sample.s + 700) * 2
        )
      );
    return { depth, d: `M0 0H${W}V${H}H0Z${written(inner)}`, ...burnTone(depth) };
  });
  const soot: string[] = [];
  for (let i = 0; i < 520; i++) {
    const sample = sampleAt(random() * PERIMETER);
    const depth = shape.smooth(sample.s) + shape.burn(sample.s) * (0.1 + random() ** 1.6 * 1.6);
    const at = placed(sample, depth);
    const size = between(random, 0.4, random() < 0.1 ? 2.4 : 1.2);
    soot.push(
      `M${at.x.toFixed(1)} ${at.y.toFixed(1)}h${size.toFixed(1)}v${size.toFixed(1)}h${(-size).toFixed(1)}z`
    );
  }
  return {
    edge: written(edgePoints),
    fringe: written(keep(fibres, [enter, leave])),
    crust: runs(ripped, false),
    tornLine: runs(ripped, true),
    flap: written(flap),
    bands,
    soot: soot.join(""),
  };
}
