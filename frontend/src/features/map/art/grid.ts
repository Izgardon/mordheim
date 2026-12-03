/**
 * Buckets for laying out the city quickly: the streets' segments, to ask how far a point is from a
 * street and which way it runs, and the footprints already placed, so no two houses overlap.
 */
import type { Point } from "../map-geometry";
import { distanceToSegment } from "./geography";

const CELL = 24;
const key = (cx: number, cy: number) => cx * 4096 + cy;

class Buckets<T> {
  private cells = new Map<number, T[]>();

  put(item: T, low: Point, high: Point) {
    for (let cx = Math.floor(low.x / CELL); cx <= Math.floor(high.x / CELL); cx++) {
      for (let cy = Math.floor(low.y / CELL); cy <= Math.floor(high.y / CELL); cy++) {
        const list = this.cells.get(key(cx, cy));
        if (list) list.push(item);
        else this.cells.set(key(cx, cy), [item]);
      }
    }
  }

  /** Calls `visit` with each item near `p` (an item may come more than once) until it answers true. */
  some(p: Point, reach: number, visit: (item: T) => boolean) {
    const x0 = Math.floor((p.x - reach) / CELL);
    const x1 = Math.floor((p.x + reach) / CELL);
    const y0 = Math.floor((p.y - reach) / CELL);
    const y1 = Math.floor((p.y + reach) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const list = this.cells.get(key(cx, cy));
        if (list) for (const item of list) if (visit(item)) return true;
      }
    }
    return false;
  }
}

type Segment = { a: Point; b: Point; half: number };

export class StreetGrid {
  private buckets = new Buckets<Segment>();

  /** A street as a line of points, `width` wide. */
  addStreet(points: Point[], width: number) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const low = { x: Math.min(a.x, b.x) - width, y: Math.min(a.y, b.y) - width };
      const high = { x: Math.max(a.x, b.x) + width, y: Math.max(a.y, b.y) + width };
      this.buckets.put({ a, b, half: width / 2 }, low, high);
    }
  }

  /** No street's side within `margin` of the point. */
  clear(p: Point, margin: number) {
    return !this.buckets.some(
      p,
      margin + 8,
      (s) => distanceToSegment(p, s.a, s.b) < s.half + margin
    );
  }

  /** The nearest street within `reach`: how far its side is and which way it runs. */
  nearest(p: Point, reach: number) {
    let best: { distance: number; angle: number } | null = null;
    this.buckets.some(p, reach, (s) => {
      const distance = distanceToSegment(p, s.a, s.b) - s.half;
      if (distance < reach && (!best || distance < best.distance)) {
        best = { distance, angle: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) };
      }
      return false;
    });
    return best as { distance: number; angle: number } | null;
  }
}

type Footprint = { corners: Point[]; low: Point; high: Point };

/** The span of some points along a direction. */
function span(points: Point[], nx: number, ny: number) {
  let low = Infinity;
  let high = -Infinity;
  for (const r of points) {
    const at = r.x * nx + r.y * ny;
    if (at < low) low = at;
    if (at > high) high = at;
  }
  return [low, high];
}

/** Whether two convex shapes are apart along some edge's normal (with `gap` between). */
function apart(a: Point[], b: Point[], gap: number) {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i++) {
      const p = shape[i];
      const q = shape[(i + 1) % shape.length];
      const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = (p.y - q.y) / length;
      const ny = (q.x - p.x) / length;
      const [aLow, aHigh] = span(a, nx, ny);
      const [bLow, bHigh] = span(b, nx, ny);
      if (aLow > bHigh + gap || bLow > aHigh + gap) return true;
    }
  }
  return false;
}

export class FootprintGrid {
  private buckets = new Buckets<Footprint>();

  private bounds(corners: Point[]) {
    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    return {
      low: { x: Math.min(...xs), y: Math.min(...ys) },
      high: { x: Math.max(...xs), y: Math.max(...ys) },
    };
  }

  /** Room for this footprint, `gap` clear of every one placed. */
  fits(corners: Point[], gap: number) {
    const { low, high } = this.bounds(corners);
    const centre = { x: (low.x + high.x) / 2, y: (low.y + high.y) / 2 };
    const reach = Math.max(high.x - low.x, high.y - low.y) / 2 + gap + 2;
    return !this.buckets.some(centre, reach, (other) => {
      if (other.high.x + gap < low.x || other.low.x - gap > high.x) return false;
      if (other.high.y + gap < low.y || other.low.y - gap > high.y) return false;
      return !apart(corners, other.corners, gap);
    });
  }

  add(corners: Point[]) {
    const { low, high } = this.bounds(corners);
    this.buckets.put({ corners, low, high }, low, high);
  }
}
