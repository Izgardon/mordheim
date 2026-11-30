import { useQueryClient } from "@tanstack/react-query";

import { refreshAfterBounty, writeBounty } from "@/features/bounties/api/bounty-queries";
import type { Bounty } from "@/features/bounties/types";
import { writeCampaignAnswer } from "@/features/campaigns/hooks/useCampaignQuery";
import { invalidateWhoCan } from "@/features/items/api/who-can-queries";
import { WHO_CAN_KINDS, invalidateHeldCopies } from "@/lib/catalogue-queries";
import { queryKeys, type CatalogueKind } from "@/lib/query-keys";
import {
  useCampaignBountyChanges,
  useCampaignEncampmentChanges,
  useCampaignMapChanges,
  useCampaignCatalogueChanges,
  useCampaignUpdates,
  useCampaignWarbandChanges,
} from "@/lib/realtime";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

/** The server's catalogue kinds (`catalogue.changed {kind}`) as the cached lists name them. */
const CATALOGUE_KINDS: Record<string, CatalogueKind> = {
  items: "items",
  item_rules: "item-rules",
  skills: "skills",
  skill_groups: "skill-groups",
  spells: "spells",
  specials: "specials",
  races: "races",
  bestiary: "bestiary",
  hired_swords: "hired-swords",
  dramatis_personae: "dramatis-personae",
};

/** The cached list a `catalogue.changed` names, or null for a kind this app doesn't cache. */
export const catalogueKindOf = (serverKind: string): CatalogueKind | null =>
  CATALOGUE_KINDS[serverKind] ?? null;

/**
 * Campaign changes made by other members reach this one live (CAMP-NEW-07): `campaign.updated`
 * (a start, settings, a new join code, archive or restore) is written over the cached campaign,
 * keeping the reader's own role, permissions, capabilities and unread count. `catalogue.changed`
 * (BUG-80) marks that kind's lists stale (every variant, e.g. the Archived one) and its cached
 * single entries (a hired sword's detail): what is on screen reads again at once, the rest on its
 * next visit; `exploration_charts` marks the campaign's exploration chart stale instead, since the
 * page reads it from its own endpoint, and `plots` the campaign's plots the same way (`scenarios`
 * its scenarios and their catalogue). For a kind units carry, the
 * campaign's warband sheets (and stashes, for items) are marked stale too, since another member's
 * edit or Revert may have moved or changed their copies. `warband.changed {warband_id}` (another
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
    if (campaignId && kind === "plots") {
      // the plots the campaign plays with, and the ones Settings offers (apps/plots)
      void queryClient.invalidateQueries({ queryKey: queryKeys.campaign.plots(campaignId) });
    }
    if (campaignId && kind === "scenarios") {
      // the campaign's list of scenarios and the catalogue Add scenario picks from (apps/scenarios)
      void queryClient.invalidateQueries({ queryKey: queryKeys.campaign.scenarios(campaignId) });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.scenarioCatalogue(campaignId),
      });
    }
    if (campaignId && kind === "exploration_charts") {
      // the chart the post-game explores by, and the charts Settings offers (apps/exploration)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.explorationChart(campaignId),
      });
    }
    const catalogueKind = catalogueKindOf(kind);
    if (campaignId && catalogueKind) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.catalogue(campaignId, catalogueKind),
      });
      // The kind's single entries too (a hired sword's detail, open in a panel or a form).
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.catalogueEntries(campaignId, catalogueKind),
      });
      void invalidateHeldCopies(queryClient, catalogueKind, campaignId);
      if (WHO_CAN_KINDS.has(catalogueKind)) void invalidateWhoCan(queryClient, campaignId);
    }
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
