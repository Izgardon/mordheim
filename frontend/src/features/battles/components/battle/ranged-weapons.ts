import type { PrebattleUnit } from "@/features/battles/components/prebattle/prebattle-types";
import type { BattleRosterRangedShot } from "@/features/battles/types/battle-types";

/** A ranged weapon a model carries, as the Ranged helper's chips offer it. */
export type RangedWeapon = { id: number; name: string; shot: BattleRosterRangedShot };

/** The ranged weapons a model carries, in its roster's order (the server marks them `ranged`). */
export const rangedWeapons = (unit: Pick<PrebattleUnit, "items">): RangedWeapon[] =>
  (unit.items ?? []).flatMap((item) =>
    item.ranged ? [{ id: item.id, name: item.name, shot: item.ranged }] : []
  );

/**
 * A shot's Strength (William, 10 Dec 2026: "ranged attacks dont use the models strength"): a fixed
 * number as it is, "As user" the model's S plus its step; null when the server couldn't read it or
 * the model has no S.
 */
export function shotStrength(
  shot: BattleRosterRangedShot,
  userStrength: number | null | undefined
) {
  if (shot.fixed !== null) return shot.fixed;
  if (shot.userPlus === null || typeof userStrength !== "number") return null;
  return Math.max(1, userStrength + shot.userPlus);
}
