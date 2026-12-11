import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { rollBattleChart } from "@/features/battles/api/battles-api";
import type { BattleEvent, BattleState } from "@/features/battles/types/battle-types";
import { showRoll } from "@/lib/dice-3d";
import { getErrorMessage } from "@/lib/get-error-message";

type Params = {
  campaignId: number;
  battleId: number;
  events: BattleEvent[];
  userId: number | undefined;
  applyBattleResponse: (next: BattleState) => void;
};

/** Another player's chart roll, thrown on this screen as it arrives (never the ones read on opening). */
function useOthersRolls(events: BattleEvent[], userId?: number) {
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
      const { dice, faces } = event.payload_json;
      showRoll({ dice, values: faces, colour: null }); // the feed names who rolled and on what
    }
  }, [events, userId]);
}

/**
 * A roll on one of the campaign's charts flagged for battle, in the pre-battle (the game's) or the
 * fight (each turn's): the app's dice or the faces typed from the table, sent to the server, which
 * finds the result and posts it to every player's feed; the answer is merged into the cached battle
 * like every battle write. Another player's roll is thrown here as it arrives.
 */
export function useChartRoll({
  campaignId,
  battleId,
  events,
  userId,
  applyBattleResponse,
}: Params) {
  const [rolling, setRolling] = useState<number | null>(null);
  useOthersRolls(events, userId);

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

  return { roll, rolling };
}
