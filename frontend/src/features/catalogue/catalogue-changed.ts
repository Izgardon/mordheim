import type { QueryClient } from "@tanstack/react-query";

import { invalidateWhoCan } from "@/features/items/api/who-can-queries";
import { templatesChanged } from "@/features/warband-templates/api/editor-queries";
import { WHO_CAN_KINDS, invalidateHeldCopies } from "@/lib/catalogue-queries";
import { queryKeys, type CatalogueKind } from "@/lib/query-keys";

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
 * What a change to one of the server's catalogue lists marks stale (`catalogue.changed {kind}`,
 * another member's write; or a Restore in Settings → Archived, whose writer's socket the event
 * skips): the kind's list and its cached single entries (a hired sword's detail), the campaign's
 * warband sheets (and stashes, for items) for a kind units carry, since an edit or Revert may have
 * moved or changed their copies, and what the warbands can buy, hire or learn. `plots`,
 * `scenarios`, `exploration_charts` and `warband_templates` are read from their own endpoints, so
 * those are marked stale instead. Settings → Archived is marked stale whatever the kind.
 */
export function catalogueChanged(queryClient: QueryClient, campaignId: number, serverKind: string) {
  const stale = (queryKey: readonly unknown[]) => void queryClient.invalidateQueries({ queryKey });
  stale(queryKeys.campaign.archivedCatalogue(campaignId));
  if (serverKind === "plots") {
    // the plots the campaign plays with, and the ones Settings offers (apps/plots)
    stale(queryKeys.campaign.plots(campaignId));
  }
  if (serverKind === "scenarios") {
    // the campaign's list of scenarios and the catalogue Add scenario picks from (apps/scenarios)
    stale(queryKeys.campaign.scenarios(campaignId));
    stale(queryKeys.campaign.scenarioCatalogue(campaignId));
  }
  if (serverKind === "exploration_charts") {
    // the chart the post-game explores by, and the charts Settings offers (apps/exploration)
    stale(queryKeys.campaign.explorationChart(campaignId));
  }
  if (serverKind === "warband_templates") {
    templatesChanged(queryClient, campaignId);
  }
  const kind = catalogueKindOf(serverKind);
  if (kind) {
    stale(queryKeys.campaign.catalogue(campaignId, kind));
    stale(queryKeys.campaign.catalogueEntries(campaignId, kind));
    void invalidateHeldCopies(queryClient, kind, campaignId);
    if (WHO_CAN_KINDS.has(kind)) void invalidateWhoCan(queryClient, campaignId);
  }
}
