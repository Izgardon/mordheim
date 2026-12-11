import { describe, expect, it } from "vitest";

import type { BattleEvent, BattleParticipant } from "@/features/battles/types/battle-types";
import type { CampaignChart } from "@/features/rules/types/rule-types";

import { gameStartCharts, happenings, unrolledWarning } from "./happenings";

const chart = (id: number, title: string, battle_roll: CampaignChart["battle_roll"], order = id) =>
  ({
    id,
    campaign_id: 3,
    title,
    description: "",
    dice: battle_roll === "each_turn" ? "D66" : "2D6",
    note: "",
    umbrella: "",
    battle_roll,
    order,
    rows: [
      { id: id * 10, result: "2-6", name: "Low", text: "Low text." },
      { id: id * 10 + 1, result: "7-66", name: "High", text: "High text." },
    ],
  }) as CampaignChart;

const PARTICIPANTS = [
  { user: { id: 7, label: "Anna" } },
  { user: { id: 8, label: "Bert" } },
] as unknown as BattleParticipant[];

const rolled = (id: number, actor: number, chartId: number, round: number, rowId: number | null) =>
  ({
    id,
    type: "chart_rolled",
    actor_user_id: actor,
    created_at: "2026-12-02T10:00:00Z",
    payload_json: {
      chart_id: chartId,
      title: "",
      when: "each_turn",
      dice: "D66",
      faces: [3, 5],
      total: 35,
      round,
      row: rowId === null ? null : { id: rowId, result: "7-66", name: "High" },
    },
  }) as unknown as BattleEvent;

const SEASIDE = chart(1, "Seaside Situations", "each_turn");
const WEATHER = chart(2, "Spring weather", "game_start", 9);
const BOOTY = chart(3, "Booty", "");

describe("random happenings", () => {
  it("are each turn's charts alone, in their order", () => {
    const later = chart(5, "Strange events", "each_turn", 0);
    const list = happenings([SEASIDE, BOOTY, WEATHER, later], [], PARTICIPANTS, 1, 7);
    expect(list.map((entry) => entry.chart.title)).toEqual([
      "Strange events",
      "Seaside Situations",
    ]);
  });

  it("shows each turn's rolls for this round only, due until you roll it", () => {
    const events = [rolled(1, 8, 2, 1, 21), rolled(2, 7, 1, 1, 11), rolled(3, 8, 1, 2, null)];
    const [seaside] = happenings([SEASIDE, WEATHER], events, PARTICIPANTS, 2, 7);

    expect(seaside.rolls.map((entry) => [entry.who, entry.row])).toEqual([["Bert", null]]);
    expect(seaside.due).toBe(true); // not yours this round yet

    const [later] = happenings(
      [SEASIDE, WEATHER],
      [...events, rolled(4, 7, 1, 2, 11)],
      PARTICIPANTS,
      2,
      7
    );
    expect(later.due).toBe(false);
    expect(later.rolls.map((entry) => entry.who)).toEqual(["Bert", "You"]);
  });
});

describe("the game's charts", () => {
  it("are the game start's alone, each keeping its latest roll, whatever the round", () => {
    const events = [rolled(1, 8, 2, 1, 21), rolled(2, 7, 1, 1, 11), rolled(4, 8, 2, 2, 20)];
    const [weather, ...rest] = gameStartCharts([SEASIDE, WEATHER, BOOTY], events, PARTICIPANTS, 7);

    expect(rest).toEqual([]);
    expect(weather.rolls.map((entry) => [entry.eventId, entry.who, entry.row?.text])).toEqual([
      [4, "Bert", "Low text."],
    ]);
    expect(weather.due).toBe(false);
  });

  it("count as rolled once any of them is, by anyone", () => {
    const autumn = chart(4, "Autumn weather", "game_start");
    const [fall, spring] = gameStartCharts(
      [WEATHER, autumn],
      [rolled(1, 8, 4, 1, 40)],
      PARTICIPANTS,
      7
    );
    expect([spring.due, fall.due]).toEqual([false, false]);
    expect([spring.rolls.length, fall.rolls.length]).toEqual([0, 1]);
  });

  it("are due from the start, and read a result the chart no longer holds by its words", () => {
    const [weather] = gameStartCharts([WEATHER], [], PARTICIPANTS, 7);
    expect(weather.due).toBe(true);

    const [edited] = gameStartCharts([WEATHER], [rolled(1, 7, 2, 1, 999)], PARTICIPANTS, 7);
    expect(edited.rolls[0].row).toEqual({ id: 999, result: "7-66", name: "High", text: "" });
  });
});

describe("the start's warning", () => {
  it("names the game's charts while none is rolled, and nothing once one is or there are none", () => {
    const summer = chart(4, "Summer weather", "game_start", 10);
    const autumn = chart(6, "Autumn weather", "game_start", 11);
    expect(unrolledWarning(gameStartCharts([WEATHER], [], PARTICIPANTS, 7))).toBe(
      "Spring weather hasn't been rolled."
    );
    expect(unrolledWarning(gameStartCharts([WEATHER, summer, autumn], [], PARTICIPANTS, 7))).toBe(
      "Spring weather, Summer weather or Autumn weather hasn't been rolled."
    );
    const rolledOne = gameStartCharts([WEATHER, summer], [rolled(1, 8, 4, 1, 40)], PARTICIPANTS, 7);
    expect(unrolledWarning(rolledOne)).toBeNull();
    expect(unrolledWarning(gameStartCharts([SEASIDE, BOOTY], [], PARTICIPANTS, 7))).toBeNull();
  });
});
