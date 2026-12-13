import type { ReactNode } from "react";

import { Chip, ChipLabel } from "@/components/ui/chip";
import { Switch } from "@/components/ui/switch";

import { isMissing, missingGamesOf, missingLabel } from "../../units/missing-games";
import { carriedMounts } from "../../utils/companions";
import { BADGE } from "./badge-style";
import { isGroup, liveMembers, waitingPicks, type RosterUnit } from "./unit-view";

/**
 * The card's Missing badge: a hero's or hired sword's games, or how many of a group's members miss
 * games (William, 25 Nov 2026: a henchman misses them on his own); null while every one fights.
 */
function missingBadge(entry: RosterUnit) {
  if (!isGroup(entry))
    return isMissing(entry.unit) ? missingLabel(missingGamesOf(entry.unit)) : null;
  const out = liveMembers(entry.unit).filter(isMissing).length;
  return out ? `Missing · ${out} ${out === 1 ? "member" : "members"}` : null;
}

/**
 * A card's top row of badges, every one the same chip (William, 12 Nov 2026: the row "is busy, with
 * different element sizes and styles crammed together"): a chip per mount he carries (its name
 * while ridden, "On foot" while not; pressing it mounts or dismounts) and Missing, in the head or,
 * a hero's, opposite his trading action (UnitCard). A blood pact is the card's drop and red edge
 * (UnitTitle), not a badge. Advance ready sits on the card's top edge, and a hero's
 * bounties show only on the overview (William: "dont need to see the bounty on the warband sheet
 * for a unit").
 */
export default function UnitBadges({
  entry,
  canEdit,
  onRide,
}: {
  entry: RosterUnit;
  canEdit: boolean;
  onRide: (rowId: number, on: boolean) => void;
}) {
  const { unit } = entry;
  const mounts = carriedMounts(unit.items);
  const missing = missingBadge(entry);
  return (
    <>
      {mounts.map((mount) => {
        const riding = Boolean(mount.companion);
        return (
          <Chip
            key={mount.row_id}
            pressed={riding}
            disabled={!canEdit}
            className={BADGE}
            onClick={() => onRide(mount.row_id as number, !riding)}
          >
            {riding || mounts.length > 1 ? mount.name : "On foot"}
          </Chip>
        );
      })}
      {missing ? (
        <ChipLabel tone="danger" className={BADGE}>
          {missing}
        </ChipLabel>
      ) : null}
    </>
  );
}

/** Whether the unit has a badge to show: a mount, Missing or picks to choose. */
export function hasBadges(entry: RosterUnit) {
  const { unit } = entry;
  return Boolean(
    carriedMounts(unit.items).length || missingBadge(entry) || waitingPicks(entry).length
  );
}

/**
 * The row under a card's head (every kind but a henchmen group): `start` holds his badges and, open,
 * his out of actions and advances (William, 5 Dec 2026: "all cards have this structure where the
 * kills and level ups live there"), and a hero's open card holds his trading action opposite, off
 * the badge row (William, 12 Nov 2026: "trading actions are especially space-consuming"; 22 Nov
 * 2026: "Hide trading action on simple unit card too, already shows where it matters"). Left out
 * when it holds nothing.
 */
export function UnitBadgeRow({
  entry,
  canEdit,
  onTradingAction,
  start,
  open,
}: {
  entry: RosterUnit;
  canEdit: boolean;
  open: boolean;
  onTradingAction?: (on: boolean) => void;
  start?: ReactNode;
}) {
  // a dead hero trades no more (the Hall of the Fallen's cards)
  const trading = open && entry.kind === "hero" && !entry.unit.dead;
  if (!trading && !start) return null;
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">{start}</div>
      {trading ? (
        <Switch
          look="plain"
          className="min-h-[30px] text-xs"
          checked={Boolean(entry.unit.trading_action)}
          disabled={!canEdit || !onTradingAction}
          onCheckedChange={(on) => onTradingAction?.(on)}
        >
          Trading action
        </Switch>
      ) : null}
    </div>
  );
}
