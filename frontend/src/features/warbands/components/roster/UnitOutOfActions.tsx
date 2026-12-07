import { useQuery } from "@tanstack/react-query";

import { RULE_TITLE } from "@/components/ui/entry-text";
import { GameIcon } from "@/components/ui/game-icons";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

import { unitApi } from "../../units/unit-api";
import BadgePopover from "./BadgePopover";
import { isGroup, unitKey, type RosterUnit } from "./unit-view";

/** How many a hero or hired sword has taken out of action, as the server counts them. */
function takenOut(entry: RosterUnit) {
  return isGroup(entry) ? 0 : (entry.unit.taken_out ?? 0);
}

/**
 * How many he has taken out of action, then his kills under their own title (William, 30 Nov 2026:
 * "it can still be a Kills card just with an out of actions count 'Units taken out of action: X'
 * and then a titled kill list"); the card heads Battle record, so Kills is said once (William, 7 Dec
 * 2026: "kills title is twice"); the kills are read when shown.
 */
function KillList({
  campaignId,
  warbandId,
  entry,
  name,
  count,
  memberId,
}: {
  campaignId: number;
  warbandId: number;
  entry: RosterUnit;
  name: string;
  count: number;
  /** One member of a group: only the kills that model scored. */
  memberId?: number;
}) {
  const history = useQuery({
    queryKey: queryKeys.campaign.unitKills(campaignId, warbandId, unitKey(entry)),
    queryFn: () => unitApi(entry.kind).killHistory(warbandId, entry.unit.id),
    staleTime: 30_000,
  });
  const killed = (history.data?.killed ?? []).filter(
    (kill) => memberId === undefined || kill.henchman_id === memberId
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[13px] text-ink">Units taken out of action: {count}</p>
      <h4 className={cn(RULE_TITLE, "m-0 mt-1 border-t border-line pt-2")}>Kills</h4>
      {history.isError ? (
        <span className="text-[13px] text-danger">Couldn't read the kills.</span>
      ) : history.isPending ? null : killed.length ? (
        <ol
          aria-label={`Killed by ${name}`}
          className="m-0 flex max-h-72 list-none flex-col overflow-y-auto overscroll-contain p-0"
        >
          {killed.map((kill) => (
            <li
              key={kill.id}
              className="border-t border-line py-1.5 text-[13px] font-bold text-ink first:pt-1.5"
            >
              {kill.name}
            </li>
          ))}
        </ol>
      ) : (
        <span className="text-[13px] text-faint">None</span>
      )}
    </div>
  );
}

/**
 * His Kills, on an open card (William: "just display a number that is clickable for a breakdown"):
 * the badge counts those he has taken out of action and opens the Kills card, a popover on the web
 * and a sheet on a phone. A henchmen group's are on each member's line.
 */
export default function UnitOutOfActions({
  campaignId,
  warbandId,
  entry,
  align = "end",
  member,
}: {
  campaignId: number;
  warbandId: number;
  entry: RosterUnit;
  /** The side of the count its web popover lines up with: its left edge on a card's left. */
  align?: "start" | "end";
  /** One member of a henchmen group (the members list): their count and their own kills. */
  member?: { id: number; name: string; takenOut: number };
}) {
  const count = member ? member.takenOut : takenOut(entry);
  const name = member ? member.name : entry.unit.name;
  if (!count) return null;
  return (
    <BadgePopover
      kicker="Battle record"
      name={name}
      label={`Kills: ${count} taken out of action`}
      align={align}
      badge={
        <>
          <GameIcon name="kills" className="h-3.5 w-3.5 text-danger" />
          <span className="font-mono">{count}</span>
        </>
      }
    >
      <KillList
        campaignId={campaignId}
        warbandId={warbandId}
        entry={entry}
        name={name}
        count={count}
        memberId={member?.id}
      />
    </BadgePopover>
  );
}
