import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import type { BattlePostbattleAdvance } from "@/features/battles/types/battle-types";
import { TALENT_AGAIN_NOTE } from "@/features/warbands/utils/levelup-utils";
import { cn } from "@/lib/utils";

import { useAftermathReadOnly } from "./aftermath-read-only";
import AftermathTalent, { type TalentContext } from "./AftermathTalent";
import { statGain } from "./aftermath-stat-gain";
import {
  advanceLabel,
  awaitsFollowUp,
  followUpChoice,
  rollAdvance,
  withAdvanceAt,
  withFollowUp,
  type XpRow,
} from "./aftermath-xp";

const PILL = "min-h-9 min-w-10 border px-2 text-xs font-bold";

/**
 * One advance already rolled in the Experience step: the XP it came at, the 2D6 that gave it, and,
 * where a hero's 2D6 needs his D6, an arrow to a highlighted "Roll D6: Strength or Attacks" with
 * the D6 rolled or typed right there (William, 29 Nov 2026: "just better highlighting and
 * arrows"), then an arrow to what it gives ("Needs a D6" until it is in; a stat from and to,
 * "+1 Strength 3 → 4"), and Undo. A repeat — the
 * lad's got talent on a group that has just had it — is greyed with the warning and a 2D6 to roll
 * again (William, 12 Nov 2026: "greyed with a warning, and a prompt to re-roll"), the same bar the
 * warband page's advance dialog puts on the table before the roll. Nothing is refused.
 */
export default function XpAdvanceLine({
  row,
  index,
  repeat,
  talent,
  onAdvances,
}: {
  row: XpRow;
  index: number;
  repeat: boolean;
  /** Resolves a group's lad's got talent here, when given. */
  talent?: TalentContext;
  onAdvances: (advances: XpRow["advances"]) => void;
}) {
  const readOnly = useAftermathReadOnly();
  const done = row.advances[index];
  const put = (advance: BattlePostbattleAdvance) =>
    onAdvances(withAdvanceAt(row.advances, index, advance));
  const choosable = !row.group && done.rolls.length === 2 && done.rolls[0] + done.rolls[1] === 7;
  const choice = row.group ? null : followUpChoice(done.rolls);
  const waiting = awaitsFollowUp(done);
  // a stat it raises, from and to (William, 7 Dec 2026)
  const gain = statGain(row.stats ?? null, row.advances, index);
  const arrow = <ArrowRight className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-text2">
        <span className="border border-accent-line bg-accent-soft px-2 py-0.5 font-mono text-xs font-bold text-accent-hi">
          {done.at} XP
        </span>
        <span className="font-mono text-muted-foreground">
          2D6 {done.rolls.slice(0, 2).join(" · ")}
          {choice ? ` = ${done.rolls[0] + done.rolls[1]}` : ""}
        </span>
        {choice ? (
          <>
            {arrow}
            <div
              role="group"
              aria-label={`Roll D6: ${choice[0]} or ${choice[1]}`}
              className={cn(
                "flex flex-wrap items-center gap-2 border px-2 py-1",
                waiting ? "border-primary bg-accent-soft" : "border-border"
              )}
            >
              <span className={cn("font-bold", waiting ? "text-accent-hi" : "text-text2")}>
                Roll D6: {choice[0]} or {choice[1]}
              </span>
              {readOnly ? (
                <span className="font-mono text-muted-foreground">D6 {done.rolls[2] ?? "–"}</span>
              ) : (
                <DiceEntry
                  dice="D6"
                  size="sm"
                  total={done.rolls[2] ?? null}
                  onFaces={([face]) => put(withFollowUp(done, face))}
                  button={(roll) => (
                    <Button size="sm" variant="secondary" className="h-9" onClick={roll}>
                      Roll D6
                    </Button>
                  )}
                />
              )}
              <span className="text-xs text-muted-foreground">
                1–3 {choice[0]}, 4–6 {choice[1]}
              </span>
            </div>
          </>
        ) : null}
        {arrow}
        <span
          className={cn(
            "font-bold",
            waiting ? "text-accent-hi" : repeat ? "text-muted-foreground" : "text-head"
          )}
        >
          {done.label}
        </span>
        {gain ? (
          <span className="font-mono text-[13px] font-bold text-head">
            {gain.from} → {gain.to}
          </span>
        ) : null}
        {gain?.overMax ? (
          <span className="text-xs font-semibold text-danger">Above their race maximum</span>
        ) : null}
        {choosable && !readOnly
          ? (["WS", "BS"] as const).map((stat) => (
              <button
                key={stat}
                type="button"
                aria-pressed={done.id === stat}
                onClick={() => put({ ...done, id: stat, label: advanceLabel(stat) })}
                className={cn(
                  PILL,
                  done.id === stat
                    ? "border-accent-line bg-accent-soft text-accent-hi"
                    : "border-border text-muted-foreground"
                )}
              >
                {stat}
              </button>
            ))
          : null}
        {readOnly ? null : (
          // the Injuries step's Undo, a button to tap at the table rather than a 16 px word
          <Button
            size="sm"
            variant="secondary"
            className="h-9 text-xs text-muted-foreground"
            onClick={() => onAdvances(row.advances.filter((_, at) => at !== index))}
          >
            Undo
          </Button>
        )}
      </div>
      {talent && row.group && done.id === "LGT" && !repeat ? (
        <AftermathTalent
          advance={done}
          memberIds={row.resultKeys.map((key) => Number(key.split(":")[1]))}
          talent={talent}
          onChange={put}
        />
      ) : null}
      {repeat && !readOnly ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <p role="alert" className="m-0 text-[13px] font-semibold text-danger">
            {TALENT_AGAIN_NOTE}
          </p>
          <DiceEntry
            // a roll again starts from empty boxes
            key={done.rolls.join("-")}
            dice="2D6"
            size="sm"
            onFaces={(faces) => put(rollAdvance(row.group, done.at, faces))}
            button={(roll) => (
              <Button size="sm" variant="secondary" className="h-9" onClick={roll}>
                Roll again
              </Button>
            )}
          />
        </div>
      ) : null}
    </div>
  );
}
