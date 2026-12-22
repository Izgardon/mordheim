/** Next's confirm names the dice a step still waits on, as nothing is rolled once it is locked in. */
import { describe, expect, it } from "vitest";

import type { PostbattleRenderableRow } from "@/features/battles/components/postbattle/postbattle-utils";
import type {
  BattlePostbattleState,
  BattlePostbattleSuggestion,
} from "@/features/battles/types/battle-types";

import { unrolledAdvances, unrolledExploration, unrolledInjuries } from "./aftermath-unrolled";
import type { XpRow } from "./aftermath-xp";

const row = (unitName: string, fields: Partial<PostbattleRenderableRow> = {}) =>
  ({ unitName, dead: false, seriousInjuryRolls: [], ...fields }) as PostbattleRenderableRow;
const rolled = { seriousInjuryRolls: [{ rolls: [6, 4] }] } as unknown as PostbattleRenderableRow;
const draft = (mounts: object = {}) =>
  ({ mount_survival: mounts }) as unknown as BattlePostbattleState;

describe("unrolledInjuries", () => {
  it("names everyone out of action with no roll, never one rolled for or already dead", () => {
    const rows = [row("Felix"), row("Otto", rolled), row("Ulla", { dead: true }), row("Bea")];
    expect(unrolledInjuries(rows, draft(), undefined)).toBe("Not rolled yet: Felix and Bea.");
    expect(unrolledInjuries([row("Otto", rolled)], draft(), undefined)).toBe("");
  });

  it("names a rider's mount until its survival is rolled", () => {
    const suggestion = {
      mount_survival: {
        entries: { "hero:1": { mount: "Warhorse", unit_name: "Felix", dies_on: 2 } },
      },
    } as unknown as BattlePostbattleSuggestion;
    expect(unrolledInjuries([], draft(), suggestion)).toBe("Not rolled yet: Felix's Warhorse.");
    const survived = draft({ "hero:1": { roll: 5, dead: false } });
    expect(unrolledInjuries([], survived, suggestion)).toBe("");
  });
});

describe("unrolledAdvances", () => {
  const xp = (name: string, to: number) =>
    ({ name, canGainXp: true, from: 3, to, thresholds: [4], advances: [] }) as unknown as XpRow;

  it("names those with an advance waiting", () => {
    expect(unrolledAdvances([xp("Felix", 4), xp("Otto", 3)])).toBe(
      "Advances left to roll on their cards: Felix."
    );
    expect(unrolledAdvances([xp("Otto", 3)])).toBe("");
  });
});

describe("unrolledExploration", () => {
  it("warns while there are dice to roll", () => {
    expect(unrolledExploration(4, false)).toBe("You haven't rolled your exploration dice.");
    expect(unrolledExploration(4, true)).toBe("");
    expect(unrolledExploration(0, false)).toBe("");
  });
});
