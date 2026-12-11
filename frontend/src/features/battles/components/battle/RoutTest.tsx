import { useState } from "react";
import { Dices, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import { IconButton } from "@/components/ui/icon-button";
import { NumberInput } from "@/components/ui/number-input";

import type { BattleUnitView, WarbandSide } from "./battle-units";
import { routDue, routLeadership, routPassed } from "./rout-test";

const storageKey = (battleId: number) => `rout-dismissed:${battleId}`;

function dismissedRound(battleId: number) {
  try {
    return Number(sessionStorage.getItem(storageKey(battleId))) || 0;
  } catch {
    return 0;
  }
}

function rememberDismissed(battleId: number, round: number) {
  try {
    sessionStorage.setItem(storageKey(battleId), String(round));
  } catch {
    // the prompt only stays gone for this view
  }
}

/** The test's dice and Leadership, rolled or typed, and the line saying whether it held. */
function RoutRoll({
  ld,
  onLd,
  total,
  onTotal,
}: {
  ld: string;
  onLd: (ld: string) => void;
  total: number | null;
  onTotal: (total: number) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <DiceEntry
          dice="2D6"
          onFaces={(faces) => onTotal(faces.reduce((sum, face) => sum + face, 0))}
          button={(roll) => (
            <Button size="sm" variant="secondary" className="h-10" onClick={roll}>
              <Dices aria-hidden="true" /> Roll 2D6
            </Button>
          )}
        />
        <label className="flex items-center gap-2 whitespace-nowrap text-sm text-text2">
          against Ld
          <NumberInput
            aria-label="Leadership"
            min={2}
            max={12}
            value={ld}
            onChange={(event) => onLd(event.target.value)}
            compact
            // the Roll and its dice boxes' height, on their line
            containerClassName="h-10"
            className="font-mono"
          />
        </label>
      </div>
      {total !== null ? (
        <p className="m-0 text-sm font-bold text-good">{`${total}: passed.`}</p>
      ) : null}
    </>
  );
}

/**
 * A failed test (William, 11 Dec 2026: "if a rout test is failed can we make the End Battle button
 * appear in the box that does the same as 'end my battle'. can get rid of the contents of the rout
 * box and show a line saying 'Rolled X against leadership Y' then have the end battle button
 * underneath"): the roll's line and End battle, which opens End my battle.
 */
function RoutFailed({
  total,
  ld,
  onEndBattle,
}: {
  total: number;
  ld: number;
  onEndBattle?: () => void;
}) {
  return (
    <>
      <p className="m-0 text-sm font-bold text-danger">{`Rolled ${total} against leadership ${ld}`}</p>
      {onEndBattle ? (
        <Button variant="danger" className="self-stretch sm:self-start" onClick={onEndBattle}>
          End battle
        </Button>
      ) : null}
    </>
  );
}

/**
 * One round's prompt: the test, or once it has failed, its line and End battle in its place.
 */
function RoutBox({
  side,
  heroes,
  onDismiss,
  onEndBattle,
}: {
  side: WarbandSide;
  heroes: BattleUnitView[];
  onDismiss: () => void;
  onEndBattle?: () => void;
}) {
  const leader = routLeadership(heroes);
  const [ld, setLd] = useState(leader ? String(leader.ld) : "");
  const [total, setTotal] = useState<number | null>(null);
  const target = Number(ld);
  const known = ld !== "" && Number.isFinite(target);
  const failed = total !== null && known && !routPassed(total, target);
  return (
    <section
      aria-label="Rout test"
      className="flex flex-col gap-2 border border-danger-line bg-surface p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 font-display text-base font-semibold text-head">Rout test</h3>
          {failed ? null : (
            <p className="m-0 text-xs text-muted-foreground">
              {`${side.out} of ${side.total} out of action.`}
            </p>
          )}
        </div>
        <IconButton
          aria-label="Dismiss the rout test"
          look="plain"
          className="-my-1 h-8 w-8 shrink-0"
          onClick={onDismiss}
        >
          <X aria-hidden="true" />
        </IconButton>
      </div>
      {failed ? (
        <RoutFailed total={total} ld={target} onEndBattle={onEndBattle} />
      ) : (
        <RoutRoll ld={ld} onLd={setLd} total={known ? total : null} onTotal={setTotal} />
      )}
    </section>
  );
}

/**
 * The rout test prompt over the feed: once a quarter of your models are out of action, each round
 * until you dismiss it (it comes back next round while you're still at the threshold). Nothing is
 * sent or applied: a failed test offers End battle, which opens End my battle (`onEndBattle`, left
 * out for a player who can't end his battle).
 */
export default function RoutTest({
  battleId,
  side,
  heroes,
  round,
  canAct,
  onEndBattle,
}: {
  battleId: number;
  side: WarbandSide | undefined;
  heroes: BattleUnitView[];
  round: number;
  canAct: boolean;
  onEndBattle?: () => void;
}) {
  const [dismissed, setDismissed] = useState(() => dismissedRound(battleId));
  if (!canAct || !routDue(side) || dismissed >= round) return null;
  const dismiss = () => {
    rememberDismissed(battleId, round);
    setDismissed(round);
  };
  return (
    <RoutBox
      key={round}
      side={side}
      heroes={heroes}
      onDismiss={dismiss}
      onEndBattle={onEndBattle}
    />
  );
}
