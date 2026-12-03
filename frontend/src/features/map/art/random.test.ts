import { describe, expect, it } from "vitest";

import { loopNoise, seeded } from "./random";

describe("the drawing's chance", () => {
  it("runs the same way from the same seed", () => {
    const a = seeded(3);
    const b = seeded(3);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(new Set(first).size).toBe(3);
  });

  it("makes noise that joins up round its loop and stays between -1 and 1", () => {
    const noise = loopNoise(seeded(5), 400, 80);
    expect(noise(0)).toBeCloseTo(noise(400), 6);
    for (let at = 0; at < 400; at += 7) {
      expect(Math.abs(noise(at))).toBeLessThanOrEqual(1);
    }
  });
});
