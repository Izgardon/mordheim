import { useCallback, useMemo, useState } from "react";

import {
  creatureMarkKey,
  markShown,
  roundChanges,
  unitMarkKey,
  type RoundMark,
} from "@/features/battles/components/battle/round-marks";
import type { UnitStatus } from "@/features/battles/components/battle/battle-units";
import type { BattleEvent } from "@/features/battles/types/battle-types";

/** One side's marks: the mark a model wears now, and closing it. */
export type SideRoundMarks = {
  /** Where a model's marks are kept (`round-marks.ts`), which his card carries for a strike too. */
  key: (key: string) => string;
  of: (key: string, status: UnitStatus) => RoundMark | null;
  dismiss: (key: string) => void;
};

const storageKey = (battleId: number, round: number) => `round-marks:${battleId}:${round}`;

function readDismissed(battleId: number, round: number): string[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey(battleId, round)) ?? "[]");
    return Array.isArray(stored) ? stored.filter((key) => typeof key === "string") : [];
  } catch {
    return [];
  }
}

function rememberDismissed(battleId: number, round: number, keys: string[]) {
  try {
    sessionStorage.setItem(storageKey(battleId, round), JSON.stringify(keys));
  } catch {
    // closed for this view only
  }
}

/**
 * The marks the round's step left (`round-marks.ts`): each closes on its X and stays closed for that
 * round in this browser (`sessionStorage`, as the rout test's prompt does); the next round brings
 * its own.
 */
export function useRoundMarks(battleId: number, events: BattleEvent[], round: number) {
  const changes = useMemo(() => roundChanges(events, round), [events, round]);
  const [closed, setClosed] = useState(() => ({
    round,
    keys: readDismissed(battleId, round),
  }));
  const dismissed = useMemo(
    () => (closed.round === round ? closed.keys : readDismissed(battleId, round)),
    [battleId, closed, round]
  );

  const close = useCallback(
    (markKey: string) => {
      const keys = [...readDismissed(battleId, round), markKey];
      rememberDismissed(battleId, round, keys);
      setClosed({ round, keys });
    },
    [battleId, round]
  );

  const side = useCallback(
    (toKey: (key: string) => string): SideRoundMarks => ({
      key: toKey,
      of: (key, status) =>
        dismissed.includes(toKey(key)) ? null : markShown(changes.get(toKey(key)), status),
      dismiss: (key) => close(toKey(key)),
    }),
    [changes, close, dismissed]
  );

  return useMemo(
    () => ({
      warband: (warbandId: number) => side((key) => unitMarkKey(warbandId, key)),
      creatures: side(creatureMarkKey),
    }),
    [side]
  );
}

export type RoundMarks = ReturnType<typeof useRoundMarks>;
