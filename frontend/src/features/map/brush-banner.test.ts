import { describe, expect, it } from "vitest";

import { bannerPath } from "./brush-banner";

describe("a district's brush-stroke banner", () => {
  it("is the same stroke for the same district, and another for another", () => {
    expect(bannerPath(4)).toBe(bannerPath(4));
    expect(bannerPath(4)).not.toBe(bannerPath(5));
  });

  it("stays inside its 100 by 20 box", () => {
    const numbers = [...bannerPath(9).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [
      Number(x),
      Number(y),
    ]);
    expect(numbers.length).toBeGreaterThan(40);
    for (const [x, y] of numbers) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(20);
    }
  });
});
