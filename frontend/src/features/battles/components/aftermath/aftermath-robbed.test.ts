import { describe, expect, it } from "vitest";

import type { BattlePostbattleState } from "@/features/battles/types/battle-types";
import type { WarbandSheet } from "@/features/warbands/types/warband-sheet";

import { robbedLine, robbedLosses } from "./aftermath-robbed";

const robbed = { effect: { kind: "robbed" }, result_label: "Robbed" };

describe("robbedLosses", () => {
  it("names what each living unit Robbed carries now, and no one else", () => {
    const draft = {
      unit_results: {
        "hero:1": { unit_name: "Ana", dead: false, serious_injury_rolls: [robbed] },
        "hero:2": { unit_name: "Bea", dead: false, serious_injury_rolls: [] },
        "hireling:3": { unit_name: "Cy", dead: false, serious_injury_rolls: [robbed] },
      },
    } as unknown as BattlePostbattleState;
    const sheet = {
      heroes: [{ id: 1, name: "Ana", items: [{ name: "Sword" }, { name: "Helmet" }] }],
      hirelings: [{ id: 3, name: "Cy", items: [] }],
    } as unknown as WarbandSheet;

    const losses = robbedLosses(draft, sheet);

    expect(losses).toEqual([
      { unitKey: "hero:1", unitName: "Ana", items: ["Sword", "Helmet"] },
      { unitKey: "hireling:3", unitName: "Cy", items: [] },
    ]);
    expect(robbedLine(losses[0])).toBe(
      "He loses Sword and Helmet at Next. Move what he should keep to the stash first."
    );
    expect(robbedLine(losses[1])).toBe("He carries nothing to lose.");
  });
});
