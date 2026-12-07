import { useState } from "react";
import { Dices, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import { IconButton } from "@/components/ui/icon-button";
import { NumberInput } from "@/components/ui/number-input";
import { cn } from "@/lib/utils";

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

/** The test itself: 2D6 rolled or typed against the Leadership, and whether it held. */
function RoutRoll({ heroes }: { heroes: BattleUnitView[] }) {
  const leader = routLeadership(heroes);
  const [ld, setLd] = useState(leader ? String(leader.ld) : "");
  const [total, setTotal] = useState<number | null>(null);
  const target = Number(ld);
  const known = ld !== "" && Number.isFinite(target);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <DiceEntry
          dice="2D6"
          onFaces={(faces) => setTotal(faces.reduce((sum, face) => sum + face, 0))}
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
            onChange={(event) => setLd(event.target.value)}
            compact
            // the Roll and its dice boxes' height, on their line
            containerClassName="h-10"
            className="font-mono"
          />
        </label>
      </div>
      {total !== null && known ? (
        <p
          className={cn(
            "m-0 text-sm font-bold",
            routPassed(total, target) ? "text-good" : "text-danger"
          )}
        >
          {routPassed(total, target)
            ? `${total}: passed.`
            : `${total}: failed. Your warband routs.`}
        </p>
      ) : null}
    </>
  );
}

/**
 * The rout test prompt over the feed: once a quarter of your models are out of action, each round
 * until you dismiss it (it comes back next round while you're still at the threshold). Nothing is
 * sent or applied: a rout is left with the battle's own Leave.
 */
export default function RoutTest({
  battleId,
  side,
  heroes,
  round,
  canAct,
}: {
  battleId: number;
  side: WarbandSide | undefined;
  heroes: BattleUnitView[];
  round: number;
  canAct: boolean;
}) {
  const [dismissed, setDismissed] = useState(() => dismissedRound(battleId));
  if (!canAct || !routDue(side) || dismissed >= round) return null;
  const dismiss = () => {
    rememberDismissed(battleId, round);
    setDismissed(round);
  };
  return (
    <section
      aria-label="Rout test"
      className="flex flex-col gap-2 border border-danger-line bg-surface p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 font-display text-base font-semibold text-head">Rout test</h3>
          <p className="m-0 text-xs text-muted-foreground">
            {`${side.out} of ${side.total} out of action.`}
          </p>
        </div>
        <IconButton
          aria-label="Dismiss the rout test"
          look="plain"
          className="-my-1 h-8 w-8 shrink-0"
          onClick={dismiss}
        >
          <X aria-hidden="true" />
        </IconButton>
      </div>
      <RoutRoll key={round} heroes={heroes} />
    </section>
  );
}
