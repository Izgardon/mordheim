/**
 * The drawing's pen: every shape goes into one of a few named inks (`Ink`), each drawn by MapArt as
 * one big path, so the whole city is a few dozen elements however many houses it has. Numbers are
 * written to a tenth of a pixel, each shape's points after its first as steps from the last.
 */
import type { Point } from "../map-geometry";

export const INKS = [
  // the countryside
  "field0",
  "field1",
  "field2",
  "field3",
  "hedge",
  "marsh",
  "hillFace",
  "hillLine",
  "hachure",
  "track",
  "trackEdge",
  // the ground of the city
  "road",
  "lane",
  "alley",
  "paving",
  "garden",
  "plot",
  "sand",
  "pool",
  // the river
  "flow",
  "rock",
  "cliff",
  "wood",
  // the Pit
  "crater1",
  "crater2",
  "crater3",
  "crater4",
  // what stands
  "shadow",
  "floor",
  "charFloor",
  "wallBody",
  "roofLit",
  "roofMid",
  "roofShade",
  "burntLit",
  "burntMid",
  "burntShade",
  "slateLit",
  "slateMid",
  "slateShade",
  "ruinWall",
  "line",
  "lineBold",
  "ink",
  "speck",
  "tree",
  "treeShade",
  "yew",
  "glint",
] as const;
export type Ink = (typeof INKS)[number];

const tenth = (value: number) => Math.round(value * 10) / 10;

/** Numbers as SVG writes them: a minus sign needs no space before it. */
function numbers(values: number[]) {
  let text = "";
  values.forEach((value, i) => {
    const written = String(value);
    text += i === 0 || value < 0 ? written : ` ${written}`;
  });
  return text;
}

/** A shape's points: the first where it is, the rest as steps (`l`), closed or not. */
export function pointsPath(points: Point[], closed: boolean) {
  if (points.length === 0) return "";
  let x = tenth(points[0].x);
  let y = tenth(points[0].y);
  const steps: number[] = [];
  for (const point of points.slice(1)) {
    const nx = tenth(point.x);
    const ny = tenth(point.y);
    steps.push(tenth(nx - x), tenth(ny - y));
    x = nx;
    y = ny;
  }
  return `M${numbers([tenth(points[0].x), tenth(points[0].y)])}${steps.length ? `l${numbers(steps)}` : ""}${closed ? "z" : ""}`;
}

export class Pen {
  private parts = new Map<Ink, string[]>();

  add(ink: Ink, d: string) {
    if (!d) return;
    const list = this.parts.get(ink);
    if (list) list.push(d);
    else this.parts.set(ink, [d]);
  }

  /** A closed shape. */
  shape(ink: Ink, points: Point[]) {
    this.add(ink, pointsPath(points, true));
  }

  /** An open line. */
  line(ink: Ink, points: Point[]) {
    if (points.length > 1) this.add(ink, pointsPath(points, false));
  }

  circle(ink: Ink, at: Point, r: number) {
    const x = tenth(at.x - r);
    const y = tenth(at.y);
    const d = tenth(r * 2);
    const radius = tenth(r);
    this.add(
      ink,
      `M${numbers([x, y])}a${radius} ${radius} 0 1 0 ${d} 0a${radius} ${radius} 0 1 0 ${-d} 0z`
    );
  }

  /** Every ink's path, joined. */
  paths(): Partial<Record<Ink, string>> {
    return Object.fromEntries([...this.parts].map(([ink, list]) => [ink, list.join("")]));
  }
}
