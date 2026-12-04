import { describe, expect, it } from "vitest";

import type { BattleUnitView, WarbandSide } from "./battle-units";
import { routDue, routLeadership, routPassed } from "./rout-test";

const side = (out: number, total = 12) =>
  ({ kind: "warband", out, total, routAt: Math.ceil(total / 4), mine: true }) as WarbandSide;
const hero = (name: string, ld: number, status = "standing") =>
  ({ unit: { displayName: name }, status, stats: { leadership: ld } }) as unknown as BattleUnitView;

describe("the rout test", () => {
  it("is due once a quarter are out, while someone still stands", () => {
    expect(routDue(side(2))).toBe(false);
    expect(routDue(side(3))).toBe(true);
    expect(routDue(side(12))).toBe(false);
    expect(routDue(undefined)).toBe(false);
  });

  it("takes the best Leadership of the heroes still standing", () => {
    expect(
      routLeadership([hero("Aldric", 9, "out_of_action"), hero("Bruno", 7), hero("Kurt", 8)])
    ).toEqual({ ld: 8, name: "Kurt" });
    expect(routLeadership([hero("Aldric", 9, "stunned")])).toBeNull();
  });

  it("passes at or under the Leadership", () => {
    expect(routPassed(8, 8)).toBe(true);
    expect(routPassed(9, 8)).toBe(false);
  });
});
