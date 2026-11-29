import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { BottomSheet } from "@/components/ui/bottom-sheet";
import { GameIcon } from "@/components/ui/game-icons";
import { IconButton } from "@/components/ui/icon-button";
import { queryKeys } from "@/lib/query-keys";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-media-query";

import { unitApi } from "../../units/unit-api";
import { BADGE } from "./badge-style";
import { isGroup, takenOutLine, unitKey, type RosterUnit } from "./unit-view";

/** How many a hero or hired sword has taken out of action, as the server counts them. */
function takenOut(entry: RosterUnit) {
  return isGroup(entry) ? 0 : (entry.unit.taken_out ?? 0);
}

/**
 * The line, then the names of those he killed (William, 29 Nov 2026: "on the popup only list names
 * of people they have killed, have an initial simple line of 'this char has taken X units out of
 * action' followed by their kill list"); the kills are read when shown.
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
      <p className="m-0 text-[13px] text-ink">{takenOutLine(name, count)}</p>
      {history.isError ? (
        <span className="text-[13px] text-danger">Couldn't read the kills.</span>
      ) : killed.length ? (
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
      ) : null}
    </div>
  );
}

/**
 * How many he has taken out of action, on an open card (William: "just display a number that is
 * clickable for a breakdown"; 29 Nov 2026: "Kills should be called Out of actions in a unit cards
 * kill modal"): "Out of actions 3", which opens the list in a popover on the web, a sheet on a
 * phone. A henchmen group's are on each member's line.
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
  const [open, setOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 960px)");
  const box = useRef<HTMLSpanElement>(null);
  const count = member ? member.takenOut : takenOut(entry);
  const name = member ? member.name : entry.unit.name;

  useEffect(() => {
    if (!open || isMobile) return;
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => (event.key === "Escape" ? setOpen(false) : undefined);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open, isMobile]);

  if (!count) return null;
  const list = (
    <KillList
      campaignId={campaignId}
      warbandId={warbandId}
      entry={entry}
      name={name}
      count={count}
      memberId={member?.id}
    />
  );
  return (
    <span ref={box} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Out of actions ${count}: the breakdown`}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          BADGE,
          "inline-flex items-center gap-1.5 border border-border text-ink hover:bg-raised"
        )}
      >
        <GameIcon name="kills" className="h-3.5 w-3.5 text-danger" />
        <span className="font-mono">{count}</span>
      </button>
      {open && isMobile ? (
        <BottomSheet open onOpenChange={setOpen} kicker="Out of actions" title={name}>
          {list}
        </BottomSheet>
      ) : open ? (
        <div
          role="dialog"
          aria-label={`Out of actions of ${name}`}
          className={cn(
            "absolute top-full z-30 mt-1 flex w-[min(24rem,80vw)] flex-col gap-2 border border-accent-line bg-panel p-3 text-left shadow-[0_16px_40px_var(--color-shadow)]",
            align === "start" ? "left-0" : "right-0"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
              Out of actions
            </span>
            <IconButton
              aria-label="Close"
              look="plain"
              className="h-8 w-8"
              onClick={() => setOpen(false)}
            >
              <X aria-hidden="true" />
            </IconButton>
          </div>
          {list}
        </div>
      ) : null}
    </span>
  );
}
