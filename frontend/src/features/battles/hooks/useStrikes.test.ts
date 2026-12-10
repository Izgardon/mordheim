/**
 * Kills and outs of action are queued as the timeline brings them, whoever wrote them (a kill over
 * the battle's channel arrives as a new event, fed in here as useRoundMarks' tests do): none for
 * what was there already, none with reduced motion, and one undone stops.
 */
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BattleEvent } from "@/features/battles/types/battle-types";

import { useStrikes } from "./useStrikes";

const kill = (id: number, actor = 8): BattleEvent => ({
  id,
  battle_id: 5,
  actor_user_id: actor,
  created_at: "2026-12-10T20:00:00Z",
  type: "unit_kill_recorded",
  payload_json: {
    killer: { unit_key: "hero:1", warband_id: 3 },
    victim: { unit_key: "hero:9", warband_id: 4 },
    source: "battle",
    victim_ooa: true,
    how: "melee",
  },
});

const render = (events: BattleEvent[]) =>
  renderHook(({ list }: { list: BattleEvent[] }) => useStrikes(list, 7), {
    initialProps: { list: events },
  });

afterEach(() => vi.restoreAllMocks());

describe("useStrikes", () => {
  it("queues another player's kill as it arrives, holds his victim falling, and lets it go when done", () => {
    const { result, rerender } = render([kill(1)]);
    expect(result.current.runs).toEqual([]); // what was there when the screen opened plays nothing

    rerender({ list: [kill(1), kill(2)] });
    expect(result.current.runs.map((run) => [run.id, run.own])).toEqual([[2, false]]);
    expect([...result.current.falling]).toEqual(["w4:hero:9"]);

    act(() => result.current.done(2));
    expect(result.current.runs).toEqual([]);
    expect(result.current.falling.size).toBe(0);
  });

  it("stops a kill undone while it plays", () => {
    const { result, rerender } = render([]);
    rerender({ list: [kill(2, 7)] });
    expect(result.current.runs[0]?.own).toBe(true);
    const undo: BattleEvent = {
      ...kill(3, 7),
      type: "unit_kill_voided",
      payload_json: { voided_event_id: 2 },
    };
    rerender({ list: [{ ...kill(2, 7), voided_at: "2026-12-10T20:01:00Z" }, undo] });
    expect(result.current.runs).toEqual([]);
  });

  it("plays none of it for a reader who asks for reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) => ({ matches: query.includes("reduce") }) as MediaQueryList
    );
    const { result, rerender } = render([]);
    rerender({ list: [kill(2)] });
    expect(result.current.runs).toEqual([]);
    expect(result.current.falling.size).toBe(0);
  });
});
