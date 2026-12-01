import { describe, expect, it } from "vitest";

import { outsideRange } from "./hero-picks";

describe("outsideRange", () => {
  it("reads a fixed range", () => {
    const pair = { min_heroes: 2, max_heroes: 2 } as const;
    expect(outsideRange(pair, 1, 5)).toBe(true);
    expect(outsideRange(pair, 2, 5)).toBe(false);
    expect(outsideRange(pair, 3, 5)).toBe(true);
  });

  it("reads all as every hero on the roster", () => {
    expect(outsideRange({ min_heroes: 1, max_heroes: "all" }, 4, 4)).toBe(false);
    expect(outsideRange({ min_heroes: "all", max_heroes: "all" }, 3, 4)).toBe(true);
  });
});
