import type { PostbattleRenderableRow } from "@/features/battles/components/postbattle/postbattle-utils";
import type {
  BattlePostbattleState,
  BattlePostbattleSuggestion,
} from "@/features/battles/types/battle-types";

import { listed } from "./aftermath-robbed";
import { advancesWaiting, type XpRow } from "./aftermath-xp";

/*
 * The dice a step still waits on, for Next's confirm: a step locked in takes no roll after, so it
 * says whose are missing. A warning only; the player may go on.
 */

/** Everyone out of action with no serious injury rolled, and each mount with no survival roll. */
export function unrolledInjuries(
  rows: PostbattleRenderableRow[],
  draft: BattlePostbattleState,
  suggestion: BattlePostbattleSuggestion | undefined
) {
  const units = rows
    .filter((row) => !row.dead && !row.seriousInjuryRolls.length)
    .map((row) => row.unitName);
  const mounts = Object.entries(suggestion?.mount_survival?.entries ?? {})
    .filter(([key]) => (draft.mount_survival?.[key]?.roll ?? null) === null)
    .map(([, risk]) => `${risk.unit_name}'s ${risk.mount}`);
  const names = [...units, ...mounts];
  return names.length ? `Not rolled yet: ${listed(names)}.` : "";
}

/** Everyone whose advance isn't rolled: it isn't lost, he rolls it on his card. */
export function unrolledAdvances(rows: XpRow[]) {
  const names = rows.filter((row) => advancesWaiting(row) > 0).map((row) => row.name);
  return names.length ? `Advances left to roll on their cards: ${listed(names)}.` : "";
}

/** The exploration dice, while there are any to roll. */
export const unrolledExploration = (diceCount: number, rolled: boolean) =>
  diceCount > 0 && !rolled ? "You haven't rolled your exploration dice." : "";
