import { describe, expect, it } from "vitest";

import { medalWear, seedOf, seededRandom } from "./medal-art";

describe("a medal's wear", () => {
  it("is the same every time for the same medal", () => {
    expect(medalWear("giant_slayer:hero:12")).toEqual(medalWear("giant_slayer:hero:12"));
    expect(medalWear("giant_slayer:hero:12")).not.toEqual(medalWear("giant_slayer:hero:13"));
  });

  it("draws from a seeded random", () => {
    const first = seededRandom(seedOf("kingslayer"));
    const again = seededRandom(seedOf("kingslayer"));
    const draws = [first(), first(), first()];
    expect([again(), again(), again()]).toEqual(draws);
    expect(draws.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it("weathers lightly: at most one faint scratch, and half of them none", () => {
    const wears = Array.from({ length: 40 }, (_, index) => medalWear(`rampage:hero:${index}`));
    expect(wears.some((wear) => wear.scratch === null)).toBe(true);
    const scratched = wears.filter((wear) => wear.scratch);
    expect(scratched.length).toBeGreaterThan(0);
    for (const wear of scratched)
      expect(wear.scratch).toMatch(/^M[\d.-]+ [\d.-]+ l[\d.-]+ [\d.-]+$/);
    expect(wears.every((wear) => !("blood" in wear))).toBe(true);
  });
});
