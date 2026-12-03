/**
 * The warband rules' one line (William, 2 Dec 2026: "please just put as many as can fit in line
 * with dropdown not behind it"): how many pills fit whole, in order.
 */
import { describe, expect, it } from "vitest";

import { fittingCount } from "./fitting-chips";

describe("fittingCount", () => {
  it("counts the pills that fit whole with the gaps between them, stopping at the first that doesn't", () => {
    expect(fittingCount([60, 80, 70], 300, 8)).toBe(3);
    expect(fittingCount([60, 80, 70], 226, 8)).toBe(3);
    expect(fittingCount([60, 80, 70], 225, 8)).toBe(2);
    expect(fittingCount([60, 80, 70], 140, 8)).toBe(1);
    // a short one after a long one that didn't fit stays hidden: the order is kept
    expect(fittingCount([60, 200, 10], 100, 8)).toBe(1);
  });

  it("allows half a pixel, a pill's width being fractional and the line's whole", () => {
    expect(fittingCount([50.4, 50.4], 101, 0)).toBe(2);
    expect(fittingCount([50.4, 51.2], 101, 0)).toBe(1);
  });

  it("always counts the first, which truncates when wider than the line", () => {
    expect(fittingCount([400, 20], 300, 8)).toBe(1);
    expect(fittingCount([], 300, 8)).toBe(0);
  });
});
