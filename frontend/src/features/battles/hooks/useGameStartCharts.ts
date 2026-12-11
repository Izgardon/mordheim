import { useMemo } from "react";

import { gameStartCharts, unrolledWarning } from "@/features/battles/components/battle/happenings";
import { useChartRoll } from "@/features/battles/hooks/useChartRoll";
import type {
  BattleEvent,
  BattleParticipant,
  BattleState,
} from "@/features/battles/types/battle-types";
import { useCampaignCharts } from "@/features/rules/api/rule-queries";

type Params = {
  campaignId: number;
  battleId: number;
  events: BattleEvent[];
  participants: BattleParticipant[];
  userId: number | undefined;
  applyBattleResponse: (next: BattleState) => void;
};

/**
 * The game's own charts in the pre-battle (William, 10 Dec 2026: "can we move start of the game
 * rolls like weather into the pre battle"): each with its latest roll, by anyone in the battle, the
 * roll itself, and what Start battle warns of while none is rolled.
 */
export function useGameStartCharts({ participants, ...params }: Params) {
  const { campaignId, events, userId } = params;
  const charts = useCampaignCharts(campaignId);
  const list = useMemo(
    () => gameStartCharts(charts.data ?? [], events, participants, userId),
    [charts.data, events, participants, userId]
  );
  const { roll, rolling } = useChartRoll(params);
  return { list, roll, rolling, warning: unrolledWarning(list) };
}

export type GameStartCharts = ReturnType<typeof useGameStartCharts>;
