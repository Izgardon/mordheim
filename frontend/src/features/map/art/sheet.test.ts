import { describe, expect, it } from "vitest";

import { sheetEdge } from "./sheet";
import { burnHoles, creases, foxing, teaMarks } from "./sheet-marks";

const numbers = (d: string) =>
  [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

describe("the torn and burned sheet", () => {
  const sheet = sheetEdge();

  it("is torn the same every time", () => {
    expect(sheetEdge()).toEqual(sheet);
  });

  it("keeps its edge on the paper, torn deep in places and frayed finely everywhere", () => {
    const points = numbers(sheet.edge);
    expect(points.length).toBeGreaterThan(1500);
    const inset = points.map(({ x, y }) => Math.min(x, y, 1600 - x, 1000 - y));
    expect(Math.min(...inset)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...inset)).toBeLessThan(160);
    // rips: runs of the edge reaching well in
    expect(inset.filter((depth) => depth > 45).length).toBeGreaterThan(10);
    // the fray: neighbouring points rarely sit level
    const steps = points
      .slice(1)
      .map((p, i) => Math.abs(p.x - points[i].x) + Math.abs(p.y - points[i].y));
    expect(steps.filter((step) => step > 3.2).length).toBeGreaterThan(points.length / 3);
  });

  it("folds its top right corner over and burns in from the edge in bands", () => {
    const flap = numbers(sheet.flap);
    expect(flap.length).toBeGreaterThan(10);
    for (const p of flap) expect(p.x).toBeGreaterThan(1400);
    expect(sheet.bands.length).toBeGreaterThan(10);
    expect(sheet.crust).not.toBe("");
    expect(sheet.tornLine).not.toBe("");
  });

  it("ages the same paper the same way: tea rings, foxing, creases and holes", () => {
    expect(teaMarks()).toEqual(teaMarks());
    expect(teaMarks().rings.length).toBeGreaterThan(3);
    expect(foxing()).toBe(foxing());
    expect(creases().dark).toBe(creases().dark);
    expect(burnHoles().length).toBeGreaterThan(3);
  });
});
