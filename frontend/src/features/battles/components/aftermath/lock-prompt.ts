import type { AftermathStep, BattlePostbattleState } from "@/features/battles/types/battle-types";

/**
 * What Next asks before it locks a step in (William, 29 Nov 2026: "uneditable after clicking next,
 * maybe with confirmations"); the last one also says the upkeep it pays, as it charges it then.
 */
export function lockPrompt(step: AftermathStep, upkeepGold: number) {
  if (step === "injuries") {
    return { title: "Lock in your injuries?", body: "You can't change them here after." };
  }
  if (step === "xp") {
    return { title: "Lock in your experience?", body: "You can't change it here after." };
  }
  const upkeep = upkeepGold > 0 ? ` Upkeep is paid now: ${upkeepGold} gc.` : "";
  return {
    title: "Lock in your exploration?",
    body: `This finishes your aftermath; you can't change it here after.${upkeep}`,
  };
}

/** The gold the last step charges in upkeep: each hired sword still on the roster, as camp shows. */
export function upkeepGold(draft: BattlePostbattleState, hirelingIds: number[]) {
  return Object.entries(draft.upkeep.entries)
    .filter(([key]) => !draft.unit_results[key]?.dead)
    .filter(([key]) => hirelingIds.includes(Number(key.split(":")[1])))
    .reduce((sum, [, entry]) => sum + (entry.cost ?? 0), 0);
}
