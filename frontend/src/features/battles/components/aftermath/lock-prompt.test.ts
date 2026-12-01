import { describe, expect, it } from "vitest";

import type { BattlePostbattleState } from "@/features/battles/types/battle-types";

import { lockPrompt, upkeepGold } from "./lock-prompt";

describe("lockPrompt", () => {
  it("asks before each step locks in, and says the upkeep the last one pays", () => {
    expect(lockPrompt("injuries", 0)).toEqual({
      title: "Lock in your injuries?",
      body: "You can't change them here after.",
    });
    expect(lockPrompt("explore", 0).body).toBe(
      "This finishes your post battle; you can't change it here after."
    );
    expect(lockPrompt("explore", 35).body).toContain("Upkeep is paid now: 35 gc.");
  });

  // William, 1 Dec 2026: Robbed is applied at Next, so its confirm names the loss
  it("names what Robbed takes, with the stash tip", () => {
    const robbed = [
      { unitKey: "hero:1", unitName: "Ana", items: ["Sword", "Dagger", "Helmet"] },
      { unitKey: "hero:2", unitName: "Bea", items: [] },
    ];
    expect(lockPrompt("injuries", 0, robbed).body).toBe(
      "You can't change them here after. Robbed: Ana loses Sword, Dagger and Helmet." +
        " Move what he should keep to the stash first."
    );
  });

  it("charges the hired swords still on the roster who didn't die", () => {
    const draft = {
      upkeep: {
        pay_upkeep: true,
        entries: {
          "hireling:1": { unit_name: "A", cost: 20 },
          "hireling:2": { unit_name: "B", cost: 15 },
          "hireling:3": { unit_name: "C", cost: 10 },
        },
      },
      unit_results: { "hireling:2": { dead: true } },
    } as unknown as BattlePostbattleState;
    expect(upkeepGold(draft, [1, 2])).toBe(20);
  });
});
