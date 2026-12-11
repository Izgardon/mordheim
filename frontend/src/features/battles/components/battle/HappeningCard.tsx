import { Dices } from "lucide-react";

import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import { CHART_DICE } from "@/features/rules/types/rule-types";
import type { Dice } from "@/lib/dice";
import { cn } from "@/lib/utils";

import type { Happening } from "./happenings";

const isDice = (dice: string): dice is Dice => (CHART_DICE as readonly string[]).includes(dice);

/**
 * One chart the battle rolls, in the Random happenings sheet (each turn's) or the pre-battle (the
 * game's): when it is rolled, its roll (rolled here, thrown by `DiceEntry`'s `showRoll`, or typed
 * from the table), and each roll that stands with the result it lands on.
 */
export default function HappeningCard({
  entry,
  round = 0,
  canAct,
  rolling,
  onRoll,
}: {
  entry: Happening;
  /** The fight's round, so a new one empties the boxes. */
  round?: number;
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
          key={`${round}:${rolls.at(-1)?.eventId ?? 0}`}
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
