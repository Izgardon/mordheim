import { describe, expect, it } from "vitest";

import { brushRingPath, washPath } from "./brush-ring";

const points = (path: string) =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => Math.hypot(Number(x), Number(y)));

describe("a district's painted marker", () => {
  it("paints each district its own way, and the same way every time", () => {
    expect(brushRingPath(4)).toBe(brushRingPath(4));
    expect(washPath(4)).toBe(washPath(4));
    expect(brushRingPath(4)).not.toBe(brushRingPath(5));
    expect(washPath(4)).not.toBe(washPath(5));
  });

  it("lays the ring in one stroke whose dry tail breaks into three streaks", () => {
    const shapes = brushRingPath(7).match(/M/g) ?? [];
    expect(shapes).toHaveLength(4);
    expect(brushRingPath(7).endsWith("Z")).toBe(true);
  });

  it("keeps the ring about its radius, wobbling but never far off it", () => {
    for (const seed of [1, 2, 3, 30, 31, 32]) {
      const reach = points(brushRingPath(seed, { radius: 10, width: 3 }));
      expect(Math.max(...reach)).toBeLessThan(14.5);
      expect(Math.min(...reach)).toBeGreaterThan(6);
    }
  });

  it("swells in the middle of the stroke and tapers at both ends", () => {
    // the body's outline: forward along the outside, back along the inside
    const body = brushRingPath(12).split("M")[1];
    const radii = points(body);
    const half = radii.length / 2;
    const width = (i: number) => Math.abs(radii[i] - radii[radii.length - 1 - i]);
    expect(width(0)).toBeLessThan(0.5);
    expect(width(Math.round(half * 0.45))).toBeGreaterThan(1.5);
  });

  it("washes the colour inside the ring as an uneven blot, its bloom smaller", () => {
    for (const seed of [1, 2, 3, 30]) {
      const reach = points(washPath(seed, { radius: 9 }));
      expect(Math.max(...reach)).toBeLessThan(12);
      expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(0.5);
      expect(Math.max(...points(washPath(seed, { radius: 9, bloom: true })))).toBeLessThan(10);
    }
  });
});
