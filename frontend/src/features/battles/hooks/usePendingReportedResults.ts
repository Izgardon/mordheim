import { useQuery, type QueryClient } from "@tanstack/react-query";

// api
import { listPendingReportedResults } from "../api/battles-api";

// other
import { isCampaignId } from "@/features/campaigns/hooks/useCampaignQuery";
import { queryKeys } from "@/lib/query-keys";

import { invalidateOpenBattles } from "./useOpenCampaignBattles";

/**
 * Your reported results in a campaign still waiting for answers, for the overview's card
 * (BUG-46). Refetched when a result request or answer arrives, and after you answer one.
 */
export function usePendingReportedResults(campaignId: number, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.campaign.pendingResults(campaignId),
    queryFn: ({ signal }) => listPendingReportedResults(campaignId, { signal }),
    staleTime: 30_000,
    enabled: enabled && isCampaignId(campaignId),
  });
}

/** Marks a campaign's pending results stale after one was reported, answered or withdrawn. */
export function invalidatePendingResults(queryClient: QueryClient, campaignId: number) {
  if (!isCampaignId(campaignId)) {
    return Promise.resolve();
  }
  return queryClient.invalidateQueries({ queryKey: queryKeys.campaign.pendingResults(campaignId) });
}

/**
 * After you approve, decline or withdraw a reported result. The last approval ends the battle and
 * counts it on each warband's record (and its missing games off), which the server tells the other
 * members (`warband.changed`) but never this browser: so its warbands, the standings, the battles
 * and the chronicle read again here, as Change result does.
 */
export function refreshAfterReportedAnswer(
  queryClient: QueryClient,
  campaignId: number,
  answer: { participants: { warband: { id: number } }[] } | null | undefined
) {
  if (!isCampaignId(campaignId)) return Promise.resolve();
  const stale = [
    queryKeys.campaign.battleHistory(campaignId),
    queryKeys.campaign.players(campaignId),
    [...queryKeys.campaign.all(campaignId), "chronicle"],
    ...(answer?.participants ?? []).map((entry) =>
      queryKeys.campaign.warband(campaignId, entry.warband.id)
    ),
  ];
  for (const queryKey of stale) void queryClient.invalidateQueries({ queryKey });
  void invalidateOpenBattles(queryClient, campaignId);
  return invalidatePendingResults(queryClient, campaignId);
}
