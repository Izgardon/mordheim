/**
 * The new round's marks (William, 7 Dec 2026: "still need an individual marker on units that stood
 * up/went to being knocked down at the start of a new round"): read off the round's own
 * `round_started` event, and only while the model keeps the status it gave him.
 */
import { describe, expect, it } from "vitest";

import type { BattleEvent } from "@/features/battles/types/battle-types";

import { creatureMarkKey, markShown, roundChanges, unitMarkKey } from "./round-marks";

const started = (id: number, payload: Record<string, unknown>): BattleEvent => ({
  id,
  battle_id: 1,
  actor_user_id: 7,
  created_at: "2026-12-07T20:00:00Z",
  type: "round_started",
  payload_json: payload,
});

describe("roundChanges", () => {
  const events = [
    started(1, {
      round: 2,
      forced: false,
      changes: [{ warband_id: 3, unit_key: "hero:1", status: "standing" }],
    }),
    started(2, {
      round: 3,
      forced: true,
      changes: [
        { warband_id: 3, unit_key: "hero:1", status: "knocked_down" },
        { warband_id: 4, unit_key: "custom:dog", status: "standing" },
        { neutral_key: "n1-2", status: "standing" },
        { warband_id: 4, unit_key: "hero:9", status: "asleep" },
      ],
    }),
  ];

  it("reads the current round's changes alone, a warband's by warband and a creature's by key", () => {
    expect([...roundChanges(events, 3)]).toEqual([
      [unitMarkKey(3, "hero:1"), "knocked_down"],
      [unitMarkKey(4, "custom:dog"), "stood_up"],
      [creatureMarkKey("n1-2"), "stood_up"],
    ]);
    expect([...roundChanges(events, 2)]).toEqual([[unitMarkKey(3, "hero:1"), "stood_up"]]);
  });

  it("finds nothing in a round whose step changed nobody, or before the first", () => {
    expect(roundChanges([...events, started(3, { round: 4, forced: false })], 4).size).toBe(0);
    expect(roundChanges(events, 1).size).toBe(0);
  });
});

describe("markShown", () => {
  it("keeps a mark only while the model has the status the round gave him", () => {
    expect(markShown("stood_up", "standing")).toBe("stood_up");
    expect(markShown("stood_up", "knocked_down")).toBeNull();
    expect(markShown("knocked_down", "knocked_down")).toBe("knocked_down");
    expect(markShown("knocked_down", "out_of_action")).toBeNull();
    expect(markShown(undefined, "standing")).toBeNull();
  });
});
