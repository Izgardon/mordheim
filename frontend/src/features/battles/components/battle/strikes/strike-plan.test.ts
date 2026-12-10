/** What each timeline event plays (William, 10 Dec 2026): a kill by how it was made, an out of action, nothing else. */
import { describe, expect, it } from "vitest";

import type { BattleEvent } from "@/features/battles/types/battle-types";

import { freshStrikes, MOST_AT_ONCE, strikeOf, strikeTheme, voidedIds } from "./strike-plan";

const event = (id: number, type: string, payload: Record<string, unknown>, actor = 7) =>
  ({
    id,
    battle_id: 5,
    actor_user_id: actor,
    created_at: "2026-12-10T20:00:00Z",
    type,
    payload_json: payload,
  }) as BattleEvent;

const kill = (id: number, more: Record<string, unknown> = {}, actor = 7) =>
  event(
    id,
    "unit_kill_recorded",
    {
      killer: { unit_key: "hero:1", warband_id: 3 },
      victim: { unit_key: "hero:9", warband_id: 4 },
      source: "battle",
      victim_ooa: true,
      how: "shooting",
      ...more,
    },
    actor
  );

describe("strikeOf", () => {
  it("plays a kill from the killer's card to the victim's, themed by how", () => {
    expect(strikeOf(kill(10, { accolades: ["first_blood", 3] }), 7)).toEqual({
      id: 10,
      own: true,
      theme: "shooting",
      killer: "w3:hero:1",
      killerSide: "warband:3",
      victim: "w4:hero:9",
      victimSide: "warband:4",
      falls: true,
      accolades: ["first_blood"],
    });
    expect(strikeOf(kill(10), 8)?.own).toBe(false);
  });

  it("lands on a creature or nobody, and a kill that never said how is other", () => {
    const creature = strikeOf(kill(11, { victim: { neutral_key: "n1-2" }, how: undefined }), 7);
    expect(creature).toMatchObject({ victim: "n:n1-2", victimSide: null, theme: "other" });
    const typed = strikeOf(kill(12, { victim: { name: "An ogre" }, victim_ooa: false }), 7);
    expect(typed).toMatchObject({ victim: null, falls: false });
    expect(strikeTheme("melee")).toBe("melee");
    expect(strikeTheme("thrown")).toBe("other");
  });

  it("plays a model put out of action, a creature's too, and nothing for a post-battle kill or the rest", () => {
    const put = event(13, "unit_ooa_set", { unit: { unit_key: "henchman:4", warband_id: 3 } });
    expect(strikeOf(put, 7)).toMatchObject({
      theme: null,
      killer: null,
      victim: "w3:henchman:4",
      victimSide: "warband:3",
      falls: true,
    });
    const neutral = (out: boolean) =>
      event(14, "neutral_ooa_set", {
        neutral: { key: "n1-1", group_key: "n1" },
        out_of_action: out,
      });
    expect(strikeOf(neutral(true), 7)).toMatchObject({
      victim: "n:n1-1",
      victimSide: "neutral:n1",
    });
    expect(strikeOf(neutral(false), 7)).toBeNull();
    expect(strikeOf(kill(15, { source: "postbattle" }), 7)).toBeNull();
    expect(strikeOf(event(16, "unit_ooa_unset", { unit: { unit_key: "hero:1" } }), 7)).toBeNull();
    expect(strikeOf({ ...kill(17), voided_at: "2026-12-10T20:01:00Z" }, 7)).toBeNull();
  });
});

describe("freshStrikes", () => {
  it("plays only what is new since the screen opened, the newest few", () => {
    const seen = new Set([1, 2]);
    expect(freshStrikes([kill(1), kill(2)], seen, 7)).toEqual([]);
    const many = Array.from({ length: MOST_AT_ONCE + 2 }, (_, index) => kill(10 + index));
    const fresh = freshStrikes([kill(1), ...many], seen, 7);
    expect(fresh.map((strike) => strike.id)).toEqual(many.slice(-MOST_AT_ONCE).map((e) => e.id));
    expect(freshStrikes(many, seen, 7)).toEqual([]); // each once
  });

  it("knows an undone kill by its void or its undo's event", () => {
    const undo = event(20, "unit_kill_voided", { voided_event_id: 10 });
    expect([...voidedIds([kill(10), undo, { ...kill(11), voided_at: "x" }])]).toEqual([10, 11]);
  });
});
