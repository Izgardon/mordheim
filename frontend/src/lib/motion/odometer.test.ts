import { describe, expect, it } from "vitest";

import { longestColumn, odometerColumns, stripOffset } from "./odometer";

describe("odometer columns", () => {
  it("rolls each digit from the one it replaces, lined up from the right", () => {
    expect(odometerColumns("98", "102")).toEqual([
      { kind: "digit", from: 0, to: 1, steps: 1 },
      { kind: "digit", from: 9, to: 0, steps: 9 },
      { kind: "digit", from: 8, to: 2, steps: 6 },
    ]);
  });

  it("keeps what isn't a digit still, and a shorter number rolls its own digits only", () => {
    expect(odometerColumns("1,250", "-75")).toEqual([
      { kind: "static", char: "-" },
      { kind: "digit", from: 5, to: 7, steps: 2 },
      { kind: "digit", from: 0, to: 5, steps: 5 },
    ]);
  });

  it("rolls a digit that stood over a mark from 0", () => {
    expect(odometerColumns("XP 9 / 12", "XP 10 / 12")[3]).toEqual({
      kind: "digit",
      from: 0,
      to: 1,
      steps: 1,
    });
  });

  it("names the column that moves furthest, or none when nothing moves", () => {
    expect(longestColumn(odometerColumns("98", "102"))).toBe(1);
    expect(longestColumn(odometerColumns("42", "42"))).toBe(-1);
    expect(longestColumn(odometerColumns("a", "b"))).toBe(-1);
  });

  it("moves a strip of ten a tenth of its height a digit", () => {
    expect(stripOffset(0)).toBe("0%");
    expect(stripOffset(7)).toBe("-70%");
  });
});
