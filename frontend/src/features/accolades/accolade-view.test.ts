import { describe, expect, it } from "vitest";

import { ACCOLADE_REGISTRY, held } from "@/test/accolade-fixtures";

import { accoladesOn, earnedText, membersAccolades, shownAccolades } from "./accolade-view";
import type { AccoladeRegistry } from "./api/accolade-queries";

const registry: AccoladeRegistry = new Map(
  ACCOLADE_REGISTRY.map((accolade, order) => [accolade.code, { ...accolade, order }])
);

describe("a unit's accolades", () => {
  it("keep the server's order and its words, leaving out one this build doesn't know", () => {
    const shown = shownAccolades(
      [held("veteran", 9), held("someday"), held("first_blood", 2)],
      registry
    );
    expect(shown.map((entry) => entry.accolade.name)).toEqual(["Veteran", "First Blood"]);
  });

  it("are a henchmen group's members' together, gold first", () => {
    const members = [
      { accolades: [held("kingslayer", 3), held("first_blood", 1)] },
      { accolades: [held("massacre", 4), held("kingslayer", 2)] },
      {},
    ];
    const together = membersAccolades(members, registry);
    expect(together.map((entry) => [entry.code, entry.count])).toEqual([
      ["massacre", 1],
      ["kingslayer", 2],
      ["first_blood", 1],
    ]);
    expect(together[1].earned.map((time) => time.battle_number)).toEqual([2, 3]);
  });

  it("say when and where", () => {
    expect(earnedText(held("rampage", 7).earned[0])).toBe("Battle 7 · 07/12/26");
    expect(earnedText(held("gilded").earned[0])).toBe("01/12/26");
  });

  it("show unless the campaign turned them off", () => {
    expect(accoladesOn({ accolades: true })).toBe(true);
    expect(accoladesOn(null)).toBe(true);
    expect(accoladesOn({ accolades: false })).toBe(false);
  });
});
