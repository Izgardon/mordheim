/**
 * The drawing's building blocks, as a pen lays them: a footprint, a roof with its faces lit or
 * shaded by the light from the north-west, a conical tower roof, the shadow a thing casts, a tree's
 * canopy and a scatter of rubble.
 */
import type { Point } from "../map-geometry";
import type { Pen } from "./pen";
import type { Random } from "./random";

/** Where the light comes from (up and to the left), and the way shadows fall per unit of height. */
const LIGHT = { x: -0.55, y: -0.83 };
export const SHADOW = { x: 0.72, y: 0.58 };

export type Palette = "roof" | "burnt" | "slate";
export type RoofKind = "gable" | "hip" | "pyramid";

export const add = (p: Point, q: Point, k = 1): Point => ({ x: p.x + q.x * k, y: p.y + q.y * k });
export const along = (angle: number): Point => ({ x: Math.cos(angle), y: Math.sin(angle) });
export const lerp = (p: Point, q: Point, t: number): Point => ({
  x: p.x + (q.x - p.x) * t,
  y: p.y + (q.y - p.y) * t,
});

/** A rectangle's corners: `w` along `angle`, `d` across it, about `c`. */
export function box(c: Point, w: number, d: number, angle: number): Point[] {
  const u = along(angle);
  const v = { x: -u.y, y: u.x };
  return [
    add(add(c, u, -w / 2), v, -d / 2),
    add(add(c, u, w / 2), v, -d / 2),
    add(add(c, u, w / 2), v, d / 2),
    add(add(c, u, -w / 2), v, d / 2),
  ];
}

function faceInk(normal: Point, palette: Palette) {
  const light = normal.x * LIGHT.x + normal.y * LIGHT.y;
  const tone = light > 0.3 ? "Lit" : light < -0.3 ? "Shade" : "Mid";
  return `${palette}${tone}` as const;
}

/**
 * A roof over a `w` × `d` footprint: a gable's two faces meet on a ridge along `w`; a hip roof's
 * ends slope too; a pyramid's four faces meet at a point. Each face takes the tone its slope gets.
 */
export function roof(
  pen: Pen,
  c: Point,
  w: number,
  d: number,
  angle: number,
  kind: RoofKind = "gable",
  palette: Palette = "roof"
) {
  const u = along(angle);
  const v = { x: -u.y, y: u.x };
  const [p0, p1, p2, p3] = box(c, w, d, angle);
  const inset = kind === "gable" ? 0 : kind === "pyramid" ? w / 2 : Math.min(d / 2, w / 2);
  const r0 = add(c, u, -w / 2 + inset);
  const r1 = add(c, u, w / 2 - inset);
  pen.shape(faceInk({ x: -v.x, y: -v.y }, palette), [p0, p1, r1, r0]);
  pen.shape(faceInk(v, palette), [r0, r1, p2, p3]);
  if (kind !== "gable") {
    pen.shape(faceInk(u, palette), [p1, p2, r1]);
    pen.shape(faceInk({ x: -u.x, y: -u.y }, palette), [p3, p0, r0]);
  }
}

/** A round tower's conical roof (or part of one: an apse), in wedges each toned by its slope. */
export function cone(
  pen: Pen,
  c: Point,
  r: number,
  palette: Palette = "slate",
  wedges = 10,
  from = 0,
  sweep = Math.PI * 2
) {
  for (let i = 0; i < wedges; i++) {
    const a0 = from + (i / wedges) * sweep;
    const a1 = from + ((i + 1) / wedges) * sweep;
    const rim = [0, 0.5, 1].map((t) => add(c, along(a0 + (a1 - a0) * t), r));
    pen.shape(faceInk(along((a0 + a1) / 2), palette), [c, ...rim]);
  }
}

/** A building: its shadow and its roof. */
export function hall(
  pen: Pen,
  c: Point,
  w: number,
  d: number,
  angle: number,
  height: number,
  kind: RoofKind = "gable",
  palette: Palette = "slate"
) {
  shadow(pen, box(c, w, d, angle), height);
  roof(pen, c, w, d, angle, kind, palette);
}

/** Monotone chain: the convex hull of some points. */
export function hull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** The shadow a footprint `height` tall casts on the ground. */
export function shadow(pen: Pen, footprint: Point[], height: number) {
  pen.shape("shadow", hull([...footprint, ...footprint.map((p) => add(p, SHADOW, height))]));
}

/** A closed outline about `c`, its radius wandering a little (a canopy, a rock, a crater's rim). */
export function blob(c: Point, r: number, random: Random, roughness = 0.18, count = 14) {
  const phase = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + phase;
    return add(c, along(angle), r * (1 - roughness / 2 + random() * roughness));
  });
}

/**
 * A tree from above: a lumpy canopy, the side away from the light in shade, and its shadow on the
 * ground. A yew is darker and tighter.
 */
export function tree(pen: Pen, c: Point, r: number, random: Random, yew = false) {
  const lobes = 6 + Math.floor(random() * 4);
  const outline: Point[] = [];
  for (let i = 0; i < lobes; i++) {
    const a0 = (i / lobes) * Math.PI * 2;
    const a1 = ((i + 1) / lobes) * Math.PI * 2;
    const swell = r * (1.05 + random() * 0.18);
    outline.push(add(c, along(a0), r * 0.92), add(c, along((a0 + a1) / 2), swell));
  }
  pen.shape(
    "shadow",
    outline.map((p) => add(p, SHADOW, r * 0.9))
  );
  pen.shape(yew ? "yew" : "tree", outline);
  if (yew) return;
  // the run of the outline facing away from the light, closed through the canopy's middle
  const n = outline.length;
  const dark = outline.map((p) => (p.x - c.x) * LIGHT.x + (p.y - c.y) * LIGHT.y < r * 0.15);
  const start = dark.findIndex((d, i) => d && !dark[(i + n - 1) % n]);
  if (start < 0) return;
  const shade: Point[] = [];
  for (let i = start; dark[i % n] && shade.length < n; i++) shade.push(outline[i % n]);
  pen.shape("treeShade", [...shade, add(c, { x: -LIGHT.x, y: -LIGHT.y }, r * 0.3)]);
}

/** Broken stone: a few small sharp chips about a point. */
export function rubble(pen: Pen, c: Point, spread: number, count: number, random: Random) {
  for (let i = 0; i < count; i++) {
    const at = add(c, along(random() * Math.PI * 2), spread * Math.sqrt(random()));
    const size = 0.5 + random() * 1.1;
    const turn = random() * Math.PI * 2;
    pen.shape(
      "speck",
      [0, 2.1, 4.2].map((a) => add(at, along(turn + a), size))
    );
  }
}
