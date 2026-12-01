import {
  updateUnitResult,
  type PostbattleRenderableRow,
} from "@/features/battles/components/postbattle/postbattle-utils";
import type {
  BattlePostbattleSeriousInjuryRoll,
  BattlePostbattleState,
} from "@/features/battles/types/battle-types";

/*
 * Madness (William, 1 Dec 2026: "Yeah let's automate those"): a follow-up D6, rolled or typed,
 * kept on the unit's last roll. The server's split (the effect's `follow_up`) names the special
 * he gains at Next; until the D6 is in, the result is his to apply by hand.
 */

const lastRoll = (row: PostbattleRenderableRow) =>
  row.seriousInjuryRolls[row.seriousInjuryRolls.length - 1];

/** The units whose last roll is Madness: each gets the follow-up card. */
export const madnessRows = (rows: PostbattleRenderableRow[]) =>
  rows.filter((row) => !row.dead && lastRoll(row)?.effect?.kind === "madness");

/** The special the server's split gives a face, if any. */
export function madnessSpecial(roll: BattlePostbattleSeriousInjuryRoll | undefined, face: number) {
  return roll?.effect?.follow_up?.results.find((span) => span.low <= face && face <= span.high)
    ?.special;
}

/** "1–3 Stupidity, 4–6 Frenzy": the split as the card reads it. */
export const madnessSplit = (roll: BattlePostbattleSeriousInjuryRoll | undefined) =>
  (roll?.effect?.follow_up?.results ?? [])
    .map((span) => `${span.low}–${span.high} ${span.special}`)
    .join(", ");

/** The draft with the follow-up's face (or without it: back to Roll D6). */
export function withMadnessRoll(
  draft: BattlePostbattleState,
  unitKey: string,
  face: number | null
) {
  return updateUnitResult(draft, unitKey, (current) => {
    const rolls = current.serious_injury_rolls;
    const last = rolls[rolls.length - 1];
    if (!last) return current;
    const { madness: _dropped, ...roll } = last;
    const special = face === null ? undefined : madnessSpecial(last, face);
    const next =
      face === null ? roll : { ...roll, madness: { rolls: [face], name: special, special } };
    return { ...current, serious_injury_rolls: [...rolls.slice(0, -1), next] };
  });
}
