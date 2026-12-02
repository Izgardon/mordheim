import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { rollBattleChart } from "@/features/battles/api/battles-api";
import { happenings } from "@/features/battles/components/battle/happenings";
import type {
  BattleEvent,
  BattleParticipant,
  BattleState,
} from "@/features/battles/types/battle-types";
import { useCampaignCharts } from "@/features/rules/api/rule-queries";
import { showRoll } from "@/lib/dice-3d";
import { getErrorMessage } from "@/lib/get-error-message";

type Params = {
  campaignId: number;
  battleId: number;
  events: BattleEvent[];
  participants: BattleParticipant[];
  round: number;
  userId: number | undefined;
  applyBattleResponse: (next: BattleState) => void;
};

/** Another player's chart roll, thrown on this screen as it arrives (never the ones read on opening). */
function useOthersRolls(events: BattleEvent[], participants: BattleParticipant[], userId?: number) {
  const seen = useRef<Set<number> | null>(null);
  useEffect(() => {
    const rolls = events.filter((event) => event.type === "chart_rolled");
    if (seen.current === null) {
      seen.current = new Set(rolls.map((event) => event.id));
      return;
    }
    for (const event of rolls) {
      if (seen.current.has(event.id) || event.type !== "chart_rolled") continue;
      seen.current.add(event.id);
      if (event.actor_user_id === userId) continue;
      const who = participants.find((entry) => entry.user.id === event.actor_user_id)?.user.label;
      const { dice, faces, title } = event.payload_json;
      showRoll({ dice, values: faces, who, reason: title, colour: null });
    }
  }, [events, participants, userId]);
}

/**
 * Random happenings (William, 2 Dec 2026): the campaign's charts flagged for battle with what has
 * been rolled on them, and the roll itself, sent with the app's dice or the faces typed from the
 * table. The server finds the result and posts it to every player's feed; the answer is merged
 * into the cached battle like every battle write.
 */
export function useHappenings({
  campaignId,
  battleId,
  events,
  participants,
  round,
  userId,
  applyBattleResponse,
}: Params) {
  const charts = useCampaignCharts(campaignId);
  const list = useMemo(
    () => happenings(charts.data ?? [], events, participants, round, userId),
    [charts.data, events, participants, round, userId]
  );
  const [rolling, setRolling] = useState<number | null>(null);
  useOthersRolls(events, participants, userId);

  const roll = useCallback(
    async (chartId: number, faces: number[]) => {
      setRolling(chartId);
      try {
        applyBattleResponse(
          await rollBattleChart(campaignId, battleId, { chart_id: chartId, faces })
        );
      } catch (error) {
        toast.error(getErrorMessage(error, "Couldn't post that roll."));
      } finally {
        setRolling(null);
      }
    },
    [applyBattleResponse, battleId, campaignId]
  );

  return { list, roll, rolling, due: list.filter((entry) => entry.due).length };
}

export type Happenings = ReturnType<typeof useHappenings>;
