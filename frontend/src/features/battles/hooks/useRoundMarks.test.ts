/** A closed round mark stays closed for that round in this browser, and the next round brings its own. */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { BattleEvent } from "@/features/battles/types/battle-types";

import { useRoundMarks } from "./useRoundMarks";

const started = (round: number): BattleEvent => ({
  id: round,
  battle_id: 5,
  actor_user_id: 7,
  created_at: "2026-12-07T20:00:00Z",
  type: "round_started",
  payload_json: {
    round,
    forced: false,
    changes: [
      { warband_id: 3, unit_key: "hero:1", status: "standing" },
      { neutral_key: "n1-1", status: "knocked_down" },
    ],
  },
});

afterEach(() => sessionStorage.clear());

describe("useRoundMarks", () => {
  it("closes one model's mark for the round, kept across a reload, and the next round's comes back", () => {
    const events = [started(2)];
    const { result, unmount } = renderHook(
      ({ round, list }: { round: number; list: BattleEvent[] }) => useRoundMarks(5, list, round),
      { initialProps: { round: 2, list: events } }
    );

    expect(result.current.warband(3).of("hero:1", "standing")).toBe("stood_up");
    expect(result.current.warband(4).of("hero:1", "standing")).toBeNull(); // another warband's hero:1
    expect(result.current.creatures.of("n1-1", "knocked_down")).toBe("knocked_down");

    act(() => result.current.warband(3).dismiss("hero:1"));
    expect(result.current.warband(3).of("hero:1", "standing")).toBeNull();
    expect(result.current.creatures.of("n1-1", "knocked_down")).toBe("knocked_down");

    unmount();
    const again = renderHook(
      ({ round, list }: { round: number; list: BattleEvent[] }) => useRoundMarks(5, list, round),
      { initialProps: { round: 2, list: events } }
    );
    expect(again.result.current.warband(3).of("hero:1", "standing")).toBeNull();

    again.rerender({ round: 3, list: [...events, started(3)] });
    expect(again.result.current.warband(3).of("hero:1", "standing")).toBe("stood_up");
  });
});
