/**
 * A shot's Strength (William, 10 Dec 2026: "ranged attacks dont use the models strength"): the
 * server reads the weapon's strength, and the helper adds the model's S where it says "As user".
 */
import { describe, expect, it } from "vitest";

import { rangedWeapons, shotStrength } from "./ranged-weapons";

const shot = (strength: string, fixed: number | null, userPlus: number | null) => ({
  strength,
  fixed,
  userPlus,
});

describe("shotStrength", () => {
  it("takes a fixed number as it is, whatever the model's S", () => {
    expect(shotStrength(shot("4", 4, null), 3)).toBe(4);
  });

  it('reads "As user" as the model\'s S, and "As user +1" one more', () => {
    expect(shotStrength(shot("As user", null, 0), 3)).toBe(3);
    expect(shotStrength(shot("As user +1", null, 1), 3)).toBe(4);
    expect(shotStrength(shot("As user -1", null, -1), 3)).toBe(2);
  });

  it("gives nothing for a strength the server couldn't read, or an As user model with no S", () => {
    expect(shotStrength(shot("Special", null, null), 3)).toBeNull();
    expect(shotStrength(shot("As user", null, 0), null)).toBeNull();
  });
});

describe("rangedWeapons", () => {
  it("keeps the ranged weapons in the roster's order and leaves out the rest", () => {
    const bow = shot("3", 3, null);
    const axe = shot("As user +1", null, 1);
    const items = [
      { id: 1, name: "Short Bow", count: 1, singleUse: false, ranged: bow },
      { id: 2, name: "Sword", count: 1, singleUse: false },
      { id: 3, name: "Throwing Axe", count: 1, singleUse: false, ranged: axe },
    ];

    expect(rangedWeapons({ items })).toEqual([
      { id: 1, name: "Short Bow", shot: bow },
      { id: 3, name: "Throwing Axe", shot: axe },
    ]);
    expect(rangedWeapons({})).toEqual([]);
  });
});
