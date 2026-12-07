import type { BattleEvent } from "@/features/battles/types/battle-types";

import type { UnitStatus } from "./battle-units";

/**
 * The marks a new round leaves on the models its step changed (William, 7 Dec 2026: "still need an
 * individual marker on units that stood up/went to being knocked down at the start of a new
 * round, either temporary or closeable"). The server names them on the round's `round_started`
 * event (`changes`); a mark lasts that round, while the model keeps the status the round gave him.
 */
export type RoundMark = "stood_up" | "knocked_down";

export const ROUND_MARK_LABEL: Record<RoundMark, string> = {
  stood_up: "Stood up",
  knocked_down: "Now knocked down",
};

/** Where a mark is kept: a warband's unit by its warband, a neutral creature by its own key. */
export const unitMarkKey = (warbandId: number, unitKey: string) => `w${warbandId}:${unitKey}`;
export const creatureMarkKey = (creatureKey: string) => `n:${creatureKey}`;

/** The models the round's step changed, by mark key: what it made of each. */
export function roundChanges(events: BattleEvent[], round: number): Map<string, RoundMark> {
  const marks = new Map<string, RoundMark>();
  const started = [...events]
    .reverse()
    .find(
      (event) =>
        event.type === "round_started" && !event.voided_at && event.payload_json.round === round
    );
  const changes = started?.payload_json.changes;
  if (!Array.isArray(changes)) return marks;
  for (const change of changes as Record<string, unknown>[]) {
    const mark: RoundMark | null =
      change?.status === "standing"
        ? "stood_up"
        : change?.status === "knocked_down"
          ? "knocked_down"
          : null;
    if (!mark) continue;
    if (typeof change.neutral_key === "string") {
      marks.set(creatureMarkKey(change.neutral_key), mark);
    } else if (typeof change.warband_id === "number" && typeof change.unit_key === "string") {
      marks.set(unitMarkKey(change.warband_id, change.unit_key), mark);
    }
  }
  return marks;
}

const STATUS_OF: Record<RoundMark, UnitStatus> = {
  stood_up: "standing",
  knocked_down: "knocked_down",
};

/** The mark a model still wears: the round's, while he keeps the status it gave him. */
export const markShown = (mark: RoundMark | undefined, status: UnitStatus) =>
  mark && STATUS_OF[mark] === status ? mark : null;
