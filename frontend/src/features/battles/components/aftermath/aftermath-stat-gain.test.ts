import { describe, expect, it } from "vitest";

import { statGain, type XpStats } from "./aftermath-stat-gain";

const stats = (over: Partial<XpStats> = {}): XpStats => ({
  values: { strength: 3, initiative: 4, attacks: 1 },
  max: { strength: 4, initiative: 9, attacks: 4 },
  applied: false,
  ...over,
});
const S = { id: "S" };

// William, 7 Dec 2026: "if a unit gets a stat increase can we see what its going from and to"
describe("statGain", () => {
  it("reads a stat advance from the unit's profile, one up", () => {
    expect(statGain(stats(), [S], 0)).toEqual({ from: "3", to: "4", overMax: false });
  });

  it("counts an earlier advance of the stat in the same battle, and warns past the race maximum", () => {
    expect(statGain(stats(), [S, { id: "Skill" }, S], 2)).toEqual({
      from: "4",
      to: "5",
      overMax: true,
    });
  });

  it("takes this battle's advances back off a profile the locked-in step already raised", () => {
    const locked = stats({ values: { strength: 5 }, applied: true });
    expect(statGain(locked, [S, S], 0)).toMatchObject({ from: "3", to: "4" });
    expect(statGain(locked, [S, S], 1)).toMatchObject({ from: "4", to: "5" });
  });

  it("keeps a written stat's text", () => {
    const written = stats({ values: { attacks: 1 }, written: { attacks: "(2)" } });
    expect(statGain(written, [{ id: "A" }], 0)).toMatchObject({ from: "1(2)", to: "2(2)" });
  });

  it("gives nothing for a skill, a D6 still to roll, no profile or a stat with no number", () => {
    expect(statGain(stats(), [{ id: "Skill" }], 0)).toBeNull();
    expect(statGain(stats(), [{ id: "Pending" }], 0)).toBeNull();
    expect(statGain(null, [S], 0)).toBeNull();
    expect(statGain(stats({ values: { strength: null } }), [S], 0)).toBeNull();
  });

  it("warns of no maximum it doesn't know", () => {
    expect(statGain(stats({ max: null }), [S, S, S], 2)).toMatchObject({ overMax: false });
  });
});
