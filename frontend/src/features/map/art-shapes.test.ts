import { describe, expect, it } from "vitest";

import { blocksPath, riverDistance, seeded, wallDistance, wallPath, wallPoint } from "./art-shapes";

describe("the drawing of Mordheim", () => {
  it("draws the same city every time", () => {
    expect(blocksPath()).toBe(blocksPath());
    expect(wallPath()).toBe(wallPath());
    const random = seeded(3);
    expect(random()).not.toBe(random());
  });

  it("puts the wall's points on the wall", () => {
    for (const angle of [0, 1, 2.5, 4]) {
      expect(wallDistance(wallPoint(angle))).toBeCloseTo(1, 5);
    }
  });

  it("keeps every house inside the walls and off the river", () => {
    const corners = [...blocksPath().matchAll(/M([\d.]+) ([\d.]+)/g)].map(([, x, y]) => ({
      x: Number(x),
      y: Number(y),
    }));
    expect(corners.length).toBeGreaterThan(300);
    for (const corner of corners) {
      expect(wallDistance(corner)).toBeLessThan(0.9);
      expect(riverDistance(corner)).toBeGreaterThanOrEqual(42);
    }
  });
});
