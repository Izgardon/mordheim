import { useQueryClient } from "@tanstack/react-query";

import { refreshAfterBounty, writeBounty } from "@/features/bounties/api/bounty-queries";
import type { Bounty } from "@/features/bounties/types";
import { writeCampaignAnswer } from "@/features/campaigns/hooks/useCampaignQuery";
import { catalogueChanged } from "@/features/catalogue/catalogue-changed";
import { queryKeys } from "@/lib/query-keys";
import {
  useCampaignBountyChanges,
  useCampaignEncampmentChanges,
  useCampaignMapChanges,
  useCampaignCatalogueChanges,
  useCampaignUpdates,
  useCampaignWarbandChanges,
} from "@/lib/realtime";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

/**
 * Campaign changes made by other members reach this one live (CAMP-NEW-07): `campaign.updated`
 * (a start, settings, a new join code, archive or restore) is written over the cached campaign,
 * keeping the reader's own role, permissions, capabilities and unread count. `catalogue.changed`
 * (BUG-80) marks what that kind's change touches stale (`catalogueChanged`): what is on screen
 * reads again at once, the rest on its next visit. `warband.changed {warband_id}` (another
 * member switched a companion, recruited creatures or sent some back to their item) marks that
 * warband's entries stale: its sheet on screen reads again, its stash, logs and the rest on view.
 * `bounty.changed` writes the bounty into the open bounties (and its chronicle entries go stale).
 * `encampments.changed` (an encampment taken, razed or given up, or one written) reads the
 * Encampments page again when it is on screen, and marks it stale otherwise; `map.changed` the same
 * for the campaign map.
 */
export function useCampaignEvents(campaignId: number | null) {
  const queryClient = useQueryClient();
  useCampaignUpdates(campaignId, (payload) => {
    if (campaignId) {
      writeCampaignAnswer(queryClient, campaignId, payload as unknown as CampaignSummary);
    }
  });
  useCampaignCatalogueChanges(campaignId, ({ kind }) => {
    if (campaignId) catalogueChanged(queryClient, campaignId, kind);
  });
  useCampaignWarbandChanges(campaignId, ({ warband_id }) => {
    if (campaignId) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.warband(campaignId, warband_id),
      });
    }
  });
  useCampaignEncampmentChanges(campaignId, () => {
    if (campaignId) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.campaign.encampments(campaignId) });
    }
  });
  useCampaignMapChanges(campaignId, () => {
    if (campaignId) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.campaign.map(campaignId) });
    }
  });
  // Another member posted, claimed, answered or withdrew a bounty: its row as it now stands.
  useCampaignBountyChanges(campaignId, (payload) => {
    const bounty = payload as unknown as Bounty;
    if (campaignId && bounty.campaign_id === campaignId) {
      writeBounty(queryClient, bounty);
      refreshAfterBounty(queryClient, bounty);
    }
  });
}
