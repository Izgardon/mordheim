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
  /** The game's latest roll for a chart of the game start, else this round's rolls, oldest first. */
  rolls: HappeningRoll[];
  /**
   * Nothing rolled yet for the game on any of its charts (one of them is the one that applies:
   * Marienburg's four seasons), or nothing of yours this round on a chart of each turn.
   */
  due: boolean;
};

type When = "game_start" | "each_turn";

const flagged = (charts: CampaignChart[], when: When) =>
  charts.filter((chart) => chart.battle_roll === when).sort((a, b) => a.order - b.order);

/**
 * Every roll on one chart, oldest first. The result's text comes from the chart the screen holds,
 * by the row the server named, else by its words.
 */
function chartRolls(
  chart: CampaignChart,
  events: BattleEvent[],
  participants: BattleParticipant[],
  userId: number | undefined
): HappeningRoll[] {
  const who = (id: number | null) =>
    id === userId
      ? "You"
      : (participants.find((entry) => entry.user.id === id)?.user.label ?? "Someone");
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
  return rolls;
}

/**
 * The game's own charts (the weather, Sylvania's light), rolled in the pre-battle (William, 10 Dec
 * 2026: "can we move start of the game rolls like weather into the pre battle"), each with its
 * latest roll, which lasts the battle. They are due until one of them is rolled, by anyone.
 */
export function gameStartCharts(
  charts: CampaignChart[],
  events: BattleEvent[],
  participants: BattleParticipant[],
  userId: number | undefined
): Happening[] {
  const list = flagged(charts, "game_start").map((chart) => ({
    chart,
    rolls: chartRolls(chart, events, participants, userId).slice(-1),
  }));
  const due = !list.some((entry) => entry.rolls.length > 0);
  return list.map((entry) => ({ ...entry, due }));
}

/**
 * Random happenings, each turn's charts alone (William, 10 Dec 2026: "then random happenings can be
 * just that so that modal doesnt get clogged"): this round's rolls, one per player's turn, due
 * until you have rolled it this round.
 */
export function happenings(
  charts: CampaignChart[],
  events: BattleEvent[],
  participants: BattleParticipant[],
  round: number,
  userId: number | undefined
): Happening[] {
  return flagged(charts, "each_turn").map((chart) => {
    const thisRound = chartRolls(chart, events, participants, userId).filter(
      (entry) => entry.roll.round === round
    );
    return { chart, rolls: thisRound, due: !thisRound.some((entry) => entry.mine) };
  });
}

/**
 * What Start battle warns of (William, 10 Dec 2026: "try and make sure they are rolled by showing a
 * warning when starting the battle without rolling"): the game's charts while none is rolled, named
 * as one ("Weather hasn't been rolled."), or several of which one applies ("Spring weather, Summer
 * weather or Autumn weather hasn't been rolled."); null when nothing is due.
 */
export function unrolledWarning(list: Happening[]): string | null {
  const due = list.filter((entry) => entry.due).map((entry) => entry.chart.title);
  if (due.length === 0) return null;
  const named = due.length === 1 ? due[0] : `${due.slice(0, -1).join(", ")} or ${due.at(-1)}`;
  return `${named} hasn't been rolled.`;
}
