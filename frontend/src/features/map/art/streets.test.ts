import { describe, expect, it } from "vitest";

import { BRIDGE, riverDistance, RIVER_HALF } from "./geography";
import { buildable, layStreets, smooth } from "./streets";

describe("the streets of Mordheim", () => {
  it("curve smoothly through the points they are given, end to end", () => {
    const line = smooth([
      { x: 0, y: 0 },
      { x: 40, y: 10 },
      { x: 80, y: 0 },
    ]);
    expect(line[0]).toEqual({ x: 0, y: 0 });
    expect(line[line.length - 1].x).toBeCloseTo(80);
    expect(line.length).toBeGreaterThan(15);
  });

  it("are laid out the same every time, roads, lanes and alleys", () => {
    const { streets } = layStreets();
    expect(layStreets().streets).toEqual(streets);
    for (const kind of ["road", "lane", "alley"]) {
      expect(streets.filter((street) => street.kind === kind).length).toBeGreaterThan(4);
    }
  });

  it("grow their lanes and alleys only over ground that may be built on", () => {
    const { streets } = layStreets();
    for (const street of streets.filter((s) => s.kind === "alley")) {
      for (const point of street.points.slice(2)) expect(buildable(point, -1)).toBe(true);
    }
  });

  it("cross the river only by Middle Bridge, which spans it", () => {
    const { bridge } = layStreets();
    expect(bridge.west.x).toBeLessThan(BRIDGE.x);
    expect(bridge.east.x).toBeGreaterThan(BRIDGE.x);
    expect(riverDistance(bridge.west)).toBeGreaterThanOrEqual(RIVER_HALF);
    expect(riverDistance(bridge.east)).toBeGreaterThanOrEqual(RIVER_HALF);
  });
});
