import type { BattlePostbattleState } from "@/features/battles/types/battle-types";
import type { WarbandSheet } from "@/features/warbands/types/warband-sheet";

/*
 * Robbed (William, 1 Dec 2026: "Yeah let's automate those"): at Next the server takes every item
 * he carries ("all his weapons, armour and equipment are lost"), a mount too. A lossy action says
 * so plainly: the card and the lock prompt name what goes, read from the warband as it is now.
 */

export type RobbedLoss = { unitKey: string; unitName: string; items: string[] };

/** Each living unit whose last roll is Robbed, with what he carries now. */
export function robbedLosses(
  draft: BattlePostbattleState,
  sheet: WarbandSheet | undefined
): RobbedLoss[] {
  const units = [
    ...(sheet?.heroes ?? []).map((unit) => [`hero:${unit.id}`, unit] as const),
    ...(sheet?.hirelings ?? []).map((unit) => [`hireling:${unit.id}`, unit] as const),
  ];
  return Object.entries(draft.unit_results).flatMap(([unitKey, result]) => {
    const last = result.serious_injury_rolls[result.serious_injury_rolls.length - 1];
    if (result.dead || last?.effect?.kind !== "robbed" || last.apply === false) return [];
    const unit = units.find(([key]) => key === unitKey)?.[1];
    const items = (unit?.items ?? []).map((item) => item.name);
    return [{ unitKey, unitName: result.unit_name || unit?.name || unitKey, items }];
  });
}

/** "Sword, Dagger and Light Armour". */
export const listed = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** The card's line: what goes at Next, and how to keep it. */
export const robbedLine = (loss: RobbedLoss) =>
  loss.items.length
    ? `He loses ${listed(loss.items)} at Next. Move what he should keep to the stash first.`
    : "He carries nothing to lose.";
