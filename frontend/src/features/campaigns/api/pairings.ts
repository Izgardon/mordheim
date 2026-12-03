import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { isCampaignId } from "../hooks/useCampaignQuery";

/** One warband in the suggestions, with the server's lines on it ("Behind by 2 games", "In Battle 6"). */
export type PairingWarband = {
  warband_id: number;
  user_id: number;
  /** The player's name, "You" for the reader. */
  player: string;
  warband: string;
  type_name: string;
  rating: number;
  games: number;
  /** Not in a battle or a post battle (the overview's Ready). */
  ready: boolean;
  /** Not fighting a battle: one who is can't be invited (one battle at a time). */
  can_invite: boolean;
  lines: string[];
};

/** A suggested game: its warbands (yours first) and its lines ("12 rating apart", "Played twice already"). */
export type PairingGame = { warband_ids: number[]; lines: string[]; yours?: boolean };

/** `GET campaigns/<id>/battles/pairings/` (William, 3 Dec 2026: "Who plays who"). */
export type Pairings = {
  /** The reader's warband, or null without one. */
  you: number | null;
  warbands: PairingWarband[];
  /** His best 1v1s, then his best three- and four-player games. */
  yours: PairingGame[];
  /** Everyone paired, an odd one out in a three-player game; whoever is behind first. */
  round: PairingGame[];
};

export function getPairings(campaignId: number) {
  return apiRequest<Pairings>(`/campaigns/${campaignId}/battles/pairings/`, {});
}

/** The suggestions, read each time the view opens (they follow every battle). */
export function usePairings(campaignId: number, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.campaign.pairings(campaignId),
    queryFn: () => getPairings(campaignId),
    enabled: enabled && isCampaignId(campaignId),
    staleTime: 0,
  });
}
