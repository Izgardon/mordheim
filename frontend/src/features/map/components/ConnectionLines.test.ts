import { describe, expect, it } from "vitest";

import { trimRoad } from "./ConnectionLines";

describe("a road between two districts", () => {
  it("stops at each district's ring", () => {
    expect(trimRoad({ x: 0, y: 0 }, { x: 100, y: 0 }, 15)).toEqual({
      from: { x: 15, y: 0 },
      to: { x: 85, y: 0 },
    });
  });

  it("isn't drawn when the rings meet", () => {
    expect(trimRoad({ x: 0, y: 0 }, { x: 20, y: 0 }, 15)).toBeNull();
  });
});
