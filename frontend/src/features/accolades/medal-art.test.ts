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

  it("leaves some medals clean and bloodies others", () => {
    const wears = Array.from({ length: 40 }, (_, index) => medalWear(`rampage:hero:${index}`));
    expect(wears.some((wear) => wear.blood === null)).toBe(true);
    expect(wears.some((wear) => wear.blood !== null)).toBe(true);
    const bloody = wears.find((wear) => wear.blood)!.blood!;
    expect(bloody.splat).toMatch(/^M[\d.-]+ [\d.-]+( L[\d.-]+ [\d.-]+)+ Z$/);
    expect(bloody.drops).toHaveLength(6);
  });
});
