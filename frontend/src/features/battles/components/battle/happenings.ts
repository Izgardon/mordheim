import type {
  BattleEvent,
  BattleParticipant,
  ChartRolledPayload,
} from "@/features/battles/types/battle-types";
import type { CampaignChart, CampaignChartRow } from "@/features/rules/types/rule-types";

/** One roll on a chart, as the battle's events hold it: who rolled, and the server's result. */
export type HappeningRoll = {
  eventId: number;
  /** "You", or the player's name. */
  who: string;
  mine: boolean;
  roll: ChartRolledPayload;
  /** The result in full, read from the campaign's charts; null when no result holds the total. */
  row: CampaignChartRow | null;
};

/** A chart the battle rolls: what has been rolled on it that still stands, and whether it is due. */
export type Happening = {
  chart: CampaignChart;
  /** The game's roll for a chart rolled as it starts, else this round's rolls, oldest first. */
  rolls: HappeningRoll[];
  /**
   * Nothing rolled yet for the game on any of its charts (one of them is the one that applies:
   * Marienburg's four seasons), or nothing of yours this round on a chart of each turn.
   */
  due: boolean;
};

const MOMENTS = { game_start: 0, each_turn: 1 } as const;

/** The campaign's charts flagged for battle: the game's first, then each turn's, in their order. */
export function battleCharts(charts: CampaignChart[]): CampaignChart[] {
  return charts
    .filter((chart) => chart.battle_roll === "game_start" || chart.battle_roll === "each_turn")
    .sort(
      (a, b) =>
        MOMENTS[a.battle_roll as keyof typeof MOMENTS] -
          MOMENTS[b.battle_roll as keyof typeof MOMENTS] || a.order - b.order
    );
}

/**
 * Each flagged chart with the rolls that stand on it: a chart of the game start keeps its latest
 * roll for the whole battle (the weather lasts it), a chart of each turn shows this round's, one
 * per player's turn. The result's text comes from the chart the screen holds, by the row the
 * server named, else by its words. The game's charts are due until one of them is rolled.
 */
export function happenings(
  charts: CampaignChart[],
  events: BattleEvent[],
  participants: BattleParticipant[],
  round: number,
  userId: number | undefined
): Happening[] {
  const who = (id: number | null) =>
    id === userId
      ? "You"
      : (participants.find((entry) => entry.user.id === id)?.user.label ?? "Someone");
  const flagged = battleCharts(charts);
  const gameRolled = events.some(
    (event) =>
      event.type === "chart_rolled" &&
      flagged.some(
        (chart) => chart.id === event.payload_json.chart_id && chart.battle_roll === "game_start"
      )
  );
  return flagged.map((chart) => {
    const rolls: HappeningRoll[] = [];
    for (const event of events) {
      if (event.type !== "chart_rolled" || event.payload_json.chart_id !== chart.id) continue;
      const roll = event.payload_json;
      const named = roll.row;
      const row = named
        ? (chart.rows.find((entry) => entry.id === named.id) ?? { ...named, text: "" })
        : null;
      const mine = event.actor_user_id === userId;
      rolls.push({ eventId: event.id, who: who(event.actor_user_id), mine, roll, row });
    }
    if (chart.battle_roll === "game_start") {
      const last = rolls.slice(-1);
      return { chart, rolls: last, due: !gameRolled };
    }
    const thisRound = rolls.filter((entry) => entry.roll.round === round);
    return { chart, rolls: thisRound, due: !thisRound.some((entry) => entry.mine) };
  });
}
