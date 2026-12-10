import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import { prefersStill } from "@/features/battles/components/battle/strikes/strike-dom";
import {
  freshStrikes,
  voidedIds,
  type Strike,
} from "@/features/battles/components/battle/strikes/strike-plan";
import type { BattleEvent } from "@/features/battles/types/battle-types";

/**
 * The kills and outs of action to play (William, 10 Dec 2026; `strikes/`), as the timeline brings
 * them, whoever wrote them: each new one queued once, none for what was already there when the
 * screen opened, nothing at all for a reader who asks for reduced motion, and one undone stops at
 * once. `falling` holds the victims going down now, whose cards keep their stat line until their
 * strike ends so it can crack. Read in a layout effect, so a card that goes out of action never
 * paints a frame without it first.
 */
export function useStrikes(events: BattleEvent[], userId: number | undefined) {
  const seen = useRef<Set<number> | null>(null);
  if (seen.current === null) seen.current = new Set(events.map((event) => event.id));
  const [runs, setRuns] = useState<Strike[]>([]);

  useLayoutEffect(() => {
    const fresh = freshStrikes(events, seen.current ?? new Set(), userId);
    const voided = voidedIds(events);
    const added = prefersStill() ? [] : fresh.filter((strike) => !voided.has(strike.id));
    setRuns((current) => {
      const kept = current.filter((run) => !voided.has(run.id));
      return kept.length === current.length && added.length === 0 ? current : [...kept, ...added];
    });
  }, [events, userId]);

  const done = useCallback(
    (id: number) => setRuns((current) => current.filter((run) => run.id !== id)),
    []
  );

  const falling = useMemo(
    () =>
      new Set(
        runs.flatMap((run) => (run.falls && run.victim ? [run.victim] : []))
      ) as ReadonlySet<string>,
    [runs]
  );

  return useMemo(() => ({ runs, falling, done }), [done, falling, runs]);
}

export type Strikes = ReturnType<typeof useStrikes>;
