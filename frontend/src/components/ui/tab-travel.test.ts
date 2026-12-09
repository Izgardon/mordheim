import { describe, expect, it } from "vitest";

import { travelFrom } from "./tab-travel";

describe("travelFrom", () => {
  const first = document.createElement("button");
  const second = document.createElement("button");

  it("starts the ember where the tab left sits, the edges' distance apart", () => {
    expect(travelFrom({ tab: first, left: 20 }, { tab: second, left: 140 })).toBe(-120);
    expect(travelFrom({ tab: second, left: 140 }, { tab: first, left: 20 })).toBe(120);
  });

  it("doesn't move on the first pick, the same tab or no distance", () => {
    expect(travelFrom(null, { tab: first, left: 20 })).toBeNull();
    expect(travelFrom({ tab: first, left: 20 }, { tab: first, left: 60 })).toBeNull();
    expect(travelFrom({ tab: first, left: 20 }, { tab: second, left: 20 })).toBeNull();
  });
});
