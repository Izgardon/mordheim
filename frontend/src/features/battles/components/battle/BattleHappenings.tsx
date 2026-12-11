import { useState } from "react";
import { ChevronRight, Dices } from "lucide-react";

import { ATTENTION_CHIP } from "@/components/ui/attention";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { Happenings } from "@/features/battles/hooks/useHappenings";
import { cn } from "@/lib/utils";

import HappeningCard from "./HappeningCard";
import type { Happening } from "./happenings";

/**
 * Random happenings in battle (William, 2 Dec 2026): a slim bar over the feed while the campaign
 * has charts rolled each turn, saying when one is due (not rolled by you this round), in the
 * ember's attention trim while one is (William, 6 Dec 2026), and the sheet it opens with each
 * chart's roll and results. The game's own charts (the weather) are the pre-battle's (William,
 * 10 Dec 2026: "then random happenings can be just that so that modal doesnt get clogged"). Rolls
 * go to every player's feed; nothing is applied to a unit.
 */
export default function BattleHappenings({
  happenings,
  round,
  canAct,
}: {
  happenings: Happenings;
  round: number;
  canAct: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { list, due, rolling, roll } = happenings;
  if (list.length === 0) return null;
  const toRoll = canAct && due > 0;
  const latest = list
    .flatMap((entry) => entry.rolls)
    .reduce<
      Happening["rolls"][number] | null
    >((last, entry) => (last && last.eventId > entry.eventId ? last : entry), null);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        data-attention={toRoll ? "happenings" : undefined}
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 border px-3 text-left text-sm",
          toRoll ? ATTENTION_CHIP : "border-border bg-bar text-text2"
        )}
      >
        <span className="flex items-center gap-2 font-bold">
          <Dices className="h-4 w-4" aria-hidden="true" /> Random happenings
        </span>
        <span className="flex items-center gap-1 text-[13px]">
          {toRoll
            ? `Roll for round ${round}`
            : latest
              ? latest.row?.name || latest.row?.result || String(latest.roll.total)
              : null}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
      <ModalSheet
        open={open}
        onOpenChange={setOpen}
        kicker="Random happenings"
        title={`Round ${round}`}
        className="max-w-[560px]"
      >
        {list.map((entry) => (
          <HappeningCard
            key={entry.chart.id}
            entry={entry}
            round={round}
            canAct={canAct}
            rolling={rolling === entry.chart.id}
            onRoll={(faces) => void roll(entry.chart.id, faces)}
          />
        ))}
      </ModalSheet>
    </>
  );
}
