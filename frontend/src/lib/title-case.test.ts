import { describe, expect, it } from "vitest";

import { titleCase } from "./title-case";

describe("titleCase", () => {
  it("raises each word's first letter and keeps the joining words small", () => {
    expect(titleCase("mercenary captain")).toBe("Mercenary Captain");
    expect(titleCase("sister of sigmar · hired sword")).toBe("Sister of Sigmar · Hired Sword");
    expect(titleCase("the dark emissary")).toBe("The Dark Emissary");
  });

  it("keeps a capital already there and leaves an empty line empty", () => {
    expect(titleCase("Ogre Bodyguard")).toBe("Ogre Bodyguard");
    expect(titleCase("half-orc (Warrior)")).toBe("Half-orc (Warrior)");
    expect(titleCase("")).toBe("");
  });
});
