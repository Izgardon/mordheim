/**
 * Campaign charts flagged for battle, for the pre-battle's and the happenings' tests: the game's
 * Weather (2D6, campaign 1) and each turn's Seaside Situations, and a Fog roll on the weather.
 */
import type { BattleEvent } from "@/features/battles/types/battle-types";
import type { CampaignChart } from "@/features/rules/types/rule-types";

import { CAMPAIGN_ID } from "./battle-fixtures";

export const WEATHER: CampaignChart = {
  id: 4,
  campaign_id: CAMPAIGN_ID,
  title: "Weather",
  description: "Rolled once before the battle. The result lasts the whole battle.",
  dice: "2D6",
  note: "",
  umbrella: "",
  battle_roll: "game_start",
  order: 0,
  rows: [
    { id: 40, result: "2-6", name: "Fog", text: "No model may see further than 8 inches." },
    { id: 41, result: "7-12", name: "Clear", text: "Nothing changes." },
  ],
};
export const SEASIDE: CampaignChart = {
  ...WEATHER,
  id: 5,
  title: "Seaside Situations",
  battle_roll: "each_turn",
};

export const fogBy = (id: number, actor: number): BattleEvent =>
  ({
    id,
    type: "chart_rolled",
    actor_user_id: actor,
    created_at: "2026-12-10T10:00:00Z",
    payload_json: {
      chart_id: 4,
      title: "Weather",
      when: "game_start",
      dice: "2D6",
      faces: [2, 3],
      total: 5,
      round: 1,
      row: { id: 40, result: "2-6", name: "Fog" },
    },
  }) as unknown as BattleEvent;
