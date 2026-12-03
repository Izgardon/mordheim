import { describe, expect, it } from "vitest";

import { cityDrawing } from "./drawing";

describe("the drawing of Mordheim", () => {
  it("is made once, in a few dozen inks, and stays a sensible size", () => {
    const drawing = cityDrawing();
    expect(cityDrawing()).toBe(drawing);
    const inks = Object.values(drawing.inks);
    expect(inks.length).toBeGreaterThan(30);
    const size = inks.reduce((sum, d) => sum + (d?.length ?? 0), 0);
    expect(size).toBeLessThan(1_300_000);
  });
});
