import { describe, expect, it } from "vitest";

import type { BattleEvent, BattleParticipant } from "@/features/battles/types/battle-types";
import type { CampaignChart } from "@/features/rules/types/rule-types";

import { battleCharts, happenings } from "./happenings";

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
  it("lists only the charts flagged for battle, the game's before each turn's", () => {
    expect(battleCharts([SEASIDE, BOOTY, WEATHER]).map((entry) => entry.title)).toEqual([
      "Spring weather",
      "Seaside Situations",
    ]);
  });

  it("keeps the game's roll all battle and shows each turn's for this round only", () => {
    const events = [
      rolled(1, 8, 2, 1, 21),
      rolled(2, 7, 1, 1, 11),
      rolled(3, 8, 1, 2, null),
      rolled(4, 8, 2, 2, 20),
    ];
    const [weather, seaside] = happenings([SEASIDE, WEATHER], events, PARTICIPANTS, 2, 7);

    expect(weather.rolls.map((entry) => [entry.eventId, entry.row?.text])).toEqual([
      [4, "Low text."],
    ]);
    expect(weather.due).toBe(false);
    expect(seaside.rolls.map((entry) => [entry.who, entry.row])).toEqual([["Bert", null]]);
    expect(seaside.due).toBe(true); // not yours this round yet

    const later = happenings(
      [SEASIDE, WEATHER],
      [...events, rolled(5, 7, 1, 2, 11)],
      PARTICIPANTS,
      2,
      7
    );
    expect(later[1].due).toBe(false);
    expect(later[1].rolls.map((entry) => entry.who)).toEqual(["Bert", "You"]);
  });

  it("counts the game's roll done once any of its charts is rolled", () => {
    const autumn = chart(4, "Autumn weather", "game_start");
    const [fall, spring] = happenings(
      [WEATHER, autumn],
      [rolled(1, 8, 4, 1, 40)],
      PARTICIPANTS,
      1,
      7
    );
    expect([spring.due, fall.due]).toEqual([false, false]);
    expect([spring.rolls.length, fall.rolls.length]).toEqual([0, 1]);
  });

  it("is due from the start, and reads a result the chart no longer holds by its words", () => {
    const [weather] = happenings([WEATHER], [], PARTICIPANTS, 1, 7);
    expect(weather.due).toBe(true);

    const [edited] = happenings([WEATHER], [rolled(1, 7, 2, 1, 999)], PARTICIPANTS, 1, 7);
    expect(edited.rolls[0].row).toEqual({ id: 999, result: "7-66", name: "High", text: "" });
  });
});
