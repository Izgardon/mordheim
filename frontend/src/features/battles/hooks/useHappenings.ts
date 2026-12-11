import { useMemo } from "react";

import { happenings } from "@/features/battles/components/battle/happenings";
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
  round: number;
  userId: number | undefined;
  applyBattleResponse: (next: BattleState) => void;
};

/**
 * Random happenings (William, 2 Dec 2026): the campaign's charts rolled each turn with what has been
 * rolled on them this round, and the roll itself. The game's own charts are the pre-battle's
 * (William, 10 Dec 2026: `useGameStartCharts`).
 */
export function useHappenings({ participants, round, ...params }: Params) {
  const { campaignId, events, userId } = params;
  const charts = useCampaignCharts(campaignId);
  const list = useMemo(
    () => happenings(charts.data ?? [], events, participants, round, userId),
    [charts.data, events, participants, round, userId]
  );
  const { roll, rolling } = useChartRoll(params);
  return { list, roll, rolling, due: list.filter((entry) => entry.due).length };
}

export type Happenings = ReturnType<typeof useHappenings>;
