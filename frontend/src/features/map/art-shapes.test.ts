import { describe, expect, it } from "vitest";

import {
  blocksPath,
  riverDistance,
  scorches,
  seeded,
  teaStains,
  tornEdgePath,
  wallDistance,
  wallPath,
  wallPoint,
} from "./art-shapes";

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

  it("tears the sheet's edge, with rips biting deep, inside the paper", () => {
    expect(tornEdgePath()).toBe(tornEdgePath());
    const points = [...tornEdgePath().matchAll(/([\d.]+) ([\d.]+)/g)].map(([, x, y]) => ({
      x: Number(x),
      y: Number(y),
    }));
    const inset = points.map(({ x, y }) => Math.min(x, y, 1600 - x, 1000 - y));
    expect(Math.min(...inset)).toBeGreaterThanOrEqual(8);
    expect(inset.filter((depth) => depth > 40).length).toBeGreaterThan(5);
    expect(Math.max(...inset)).toBeLessThan(140);
  });

  it("stains and scorches the same sheet every time", () => {
    expect(teaStains()).toEqual(teaStains());
    for (const mark of scorches()) {
      const onEdge = [mark.x, mark.y, 1600 - mark.x, 1000 - mark.y].some((d) => d < 0.01);
      expect(onEdge).toBe(true);
    }
  });
});
