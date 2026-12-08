import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// api
import { changeBattleResult, getResultChoices } from "@/features/battles/api/battles-api";

// other
import { getErrorMessage } from "@/lib/get-error-message";
import { queryKeys } from "@/lib/query-keys";

/**
 * Change result for one ended battle (Settings → Battles, the campaign's owner and admins): what
 * the server offers, read while the dialog is open, and the write. The server corrects the record,
 * the logs and the moments, so afterwards the battle history, the chronicle, the players' records
 * and each warband in it are read again.
 */
export function useChangeResult(campaignId: number, battleId: number | null, onDone: () => void) {
  const queryClient = useQueryClient();
  const choices = useQuery({
    queryKey: queryKeys.campaign.resultChoices(campaignId, battleId ?? 0),
    queryFn: () => getResultChoices(campaignId, battleId ?? 0),
    enabled: battleId !== null,
    staleTime: 0,
  });
  const warbandIds = (choices.data?.warbands ?? []).map((warband) => warband.id);
  const mutation = useMutation({
    mutationFn: (winners: number[]) =>
      changeBattleResult(campaignId, battleId ?? 0, {
        winners,
        losers: winners.length ? warbandIds.filter((id) => !winners.includes(id)) : [],
      }),
    onSuccess: () => {
      toast.success("Result changed.");
      onDone();
      const stale = [
        queryKeys.campaign.battleHistory(campaignId),
        queryKeys.campaign.players(campaignId),
        ["campaign", campaignId, "chronicle"],
        ...warbandIds.map((id) => queryKeys.campaign.warband(campaignId, id)),
      ];
      for (const queryKey of stale) void queryClient.invalidateQueries({ queryKey });
    },
  });
  return {
    choices: choices.data ?? null,
    isLoading: choices.isPending && battleId !== null,
    loadError: choices.error ? getErrorMessage(choices.error, "Couldn't read the battle.") : "",
    change: (winners: number[]) => mutation.mutate(winners),
    isSaving: mutation.isPending,
    error: mutation.error ? getErrorMessage(mutation.error, "Couldn't change the result.") : "",
    reset: mutation.reset,
  };
}
