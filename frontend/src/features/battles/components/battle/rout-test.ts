import type { BattleUnitView, WarbandSide } from "./battle-units";

/**
 * The rout test (William, 4 Dec 2026: "at the start of a new game round if at that threshold we
 * show a removable prompt to roll it"): due while a quarter or more of your models are out of
 * action and someone is still standing.
 */
export const routDue = (side: WarbandSide | undefined): side is WarbandSide =>
  Boolean(side && side.out >= side.routAt && side.out < side.total);

/**
 * The Leadership the test is taken on: the leader's, or the best of the other heroes while he is
 * down. The battle roster doesn't name the leader, so it is the best Ld of your heroes still
 * standing, which the player can change before rolling. Null with no hero standing.
 */
export function routLeadership(heroes: BattleUnitView[]) {
  let best: { ld: number; name: string } | null = null;
  for (const view of heroes) {
    const ld = Number(view.stats.leadership);
    if (view.status !== "standing" || !Number.isFinite(ld) || ld <= 0) continue;
    if (!best || ld > best.ld) best = { ld, name: view.unit.displayName };
  }
  return best;
}

/** 2D6 at or under the Leadership passes. */
export const routPassed = (total: number, ld: number) => total <= ld;
