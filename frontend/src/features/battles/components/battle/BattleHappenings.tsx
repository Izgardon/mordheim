import { useState } from "react";
import { ChevronRight, Dices } from "lucide-react";

import { ATTENTION_CHIP } from "@/components/ui/attention";
import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { Happenings } from "@/features/battles/hooks/useHappenings";
import { CHART_DICE } from "@/features/rules/types/rule-types";
import type { Dice } from "@/lib/dice";
import { cn } from "@/lib/utils";

import type { Happening } from "./happenings";

const SECTIONS = [
  { when: "game_start", heading: "Start of the game" },
  { when: "each_turn", heading: "Start of each turn" },
] as const;

/** The sections, one with a roll due first: once the game's is rolled, each turn's leads. */
const sectionsInOrder = (list: Happening[]) => {
  const due = (when: string) =>
    list.some((entry) => entry.chart.battle_roll === when && entry.due) ? 0 : 1;
  return [...SECTIONS].sort((a, b) => due(a.when) - due(b.when));
};

const isDice = (dice: string): dice is Dice => (CHART_DICE as readonly string[]).includes(dice);

/** One chart: when it is rolled, its roll (rolled here or typed from the table), and the results. */
function HappeningCard({
  entry,
  round,
  canAct,
  rolling,
  onRoll,
}: {
  entry: Happening;
  round: number;
  canAct: boolean;
  rolling: boolean;
  onRoll: (faces: number[]) => void;
}) {
  const { chart, rolls, due } = entry;
  return (
    <article
      aria-label={chart.title}
      className={cn(
        "flex flex-col gap-2 border bg-surface p-3",
        due && canAct ? "border-ember-line" : "border-border"
      )}
    >
      <h3 className="m-0 flex items-baseline justify-between gap-2 font-display text-base font-semibold text-head">
        {chart.title}
        <span className="font-mono text-xs text-muted-foreground">{chart.dice}</span>
      </h3>
      {chart.description ? (
        <p className="m-0 text-xs text-muted-foreground">{chart.description}</p>
      ) : null}
      {canAct && isDice(chart.dice) ? (
        <DiceEntry
          // a posted roll or a new round empties the boxes for the next one
          key={`${round}:${rolls.length}`}
          dice={chart.dice}
          disabled={rolling}
          onFaces={onRoll}
          button={(roll) => (
            <Button
              size="sm"
              variant="secondary"
              className="h-10"
              disabled={rolling}
              onClick={roll}
            >
              <Dices aria-hidden="true" /> Roll {chart.dice}
            </Button>
          )}
        />
      ) : null}
      {rolls.map(({ eventId, who, roll, row }) => (
        <div key={eventId} className="flex flex-col gap-1 border-t border-line pt-2">
          <p className="m-0 text-sm text-text2">
            {who} rolled <span className="font-mono font-bold text-head">{roll.total}</span>
            {": "}
            <span className="font-bold text-ink">
              {row ? row.name || row.result : "no result on this chart"}
            </span>
          </p>
          {row?.text ? (
            <p className="m-0 whitespace-pre-line text-sm text-ink">{row.text}</p>
          ) : null}
        </div>
      ))}
    </article>
  );
}

/**
 * Random happenings in battle (William, 2 Dec 2026): a slim bar over the feed while the campaign
 * has charts flagged for battle, saying when one is due (nothing rolled for the game yet, or not
 * by you this round), in the ember's attention trim while one is (William, 6 Dec 2026), and the
 * sheet it opens with each chart's roll and results. Rolls go to every player's feed; nothing is
 * applied to a unit.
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
        {sectionsInOrder(list).map(({ when, heading }) => {
          const entries = list.filter((entry) => entry.chart.battle_roll === when);
          if (entries.length === 0) return null;
          return (
            <section key={when} aria-label={heading} className="flex flex-col gap-2">
              <h2 className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
                {heading}
              </h2>
              {entries.map((entry) => (
                <HappeningCard
                  key={entry.chart.id}
                  entry={entry}
                  round={round}
                  canAct={canAct}
                  rolling={rolling === entry.chart.id}
                  onRoll={(faces) => void roll(entry.chart.id, faces)}
                />
              ))}
            </section>
          );
        })}
      </ModalSheet>
    </>
  );
}
