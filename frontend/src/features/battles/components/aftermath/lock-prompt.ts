import type { AftermathStep, BattlePostbattleState } from "@/features/battles/types/battle-types";

import { listed, type RobbedLoss } from "./aftermath-robbed";

/**
 * What Next asks before it locks a step in (William, 29 Nov 2026: "uneditable after clicking next,
 * maybe with confirmations"); the last one also says the upkeep it pays, as it charges it then. What
 * the step still waits on (`unrolled`, `aftermath-unrolled.ts`) is said first.
 */
export function lockPrompt(
  step: AftermathStep,
  upkeepGold: number,
  robbed: RobbedLoss[] = [],
  unrolled = ""
) {
  const warning = unrolled ? `${unrolled} ` : "";
  if (step === "injuries") {
    // Robbed is lossy: what goes, and how to keep it (William, 1 Dec 2026)
    const losses = robbed
      .filter((loss) => loss.items.length)
      .map((loss) => ` Robbed: ${loss.unitName} loses ${listed(loss.items)}.`)
      .join("");
    const tip = losses ? " Move what he should keep to the stash first." : "";
    return {
      title: "Lock in your injuries?",
      body: `${warning}You can't change them here after.${losses}${tip}`,
    };
  }
  if (step === "xp") {
    return {
      title: "Lock in your experience?",
      body: `${warning}You can't change it here after.`,
    };
  }
  const upkeep = upkeepGold > 0 ? ` Upkeep is paid now: ${upkeepGold} gc.` : "";
  return {
    title: "Lock in your exploration?",
    body: `${warning}This finishes your post battle; you can't change it here after.${upkeep}`,
  };
}

/** The gold the last step charges in upkeep: each hired sword still on the roster, as camp shows. */
export function upkeepGold(draft: BattlePostbattleState, hirelingIds: number[]) {
  return Object.entries(draft.upkeep.entries)
    .filter(([key]) => !draft.unit_results[key]?.dead)
    .filter(([key]) => hirelingIds.includes(Number(key.split(":")[1])))
    .reduce((sum, [, entry]) => sum + (entry.cost ?? 0), 0);
}
