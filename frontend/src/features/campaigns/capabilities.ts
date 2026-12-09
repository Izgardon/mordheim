import { useMemo } from "react";

// api
import { useCampaignQuery } from "./hooks/useCampaignQuery";

// types
import type { CampaignMember, CampaignSummary } from "./types/campaign-types";

/**
 * What the viewer may do in a campaign, as the campaign detail reports it (design 0.29,
 * `apps/campaigns/access.py`). This is the only module that knows roles and permission codes:
 * pages gate their controls on these flags, never on `campaign.role` or the codes (the lint rule
 * in `eslint.config.js` keeps it that way).
 */
export const CAMPAIGN_CAPABILITIES = [
  "edit_settings",
  "start",
  "delete",
  "regenerate_join_code",
  "view_members",
  "grant_permissions",
  "change_roles",
  "remove_members",
  "hand_over",
  "archive",
  "restore",
  "remove_posts",
  "leave",
  // the campaign's own rules, not house rules: its owner and admins (William, 7 Nov 2026)
  "manage_campaign_rules",
  // an ended battle's result, in Settings → Battles (William, 18 Nov 2026: "for owner and admin")
  "change_results",
  // One code for adding and editing the whole catalogue, and one for deleting (decisions 4, 5).
  "edit_catalogue",
  "delete_catalogue",
  // What the catalogue does only in a campaign (William, 26 Nov 2026: a workshop is "New + edit own"):
  // editing, removing or reverting a book entry there, and its archive (Settings → Archived, Restore).
  "edit_book_catalogue",
  "archived_catalogue",
  "manage_rules",
  "manage_warbands",
  "manage_encampments",
  "manage_locations",
  // edit the campaign map, and take or give up any district for any warband (William, 30 Nov 2026)
  "manage_map",
  // add, remove and weight the campaign's scenarios (William, 24 Nov 2026)
  "manage_scenarios",
  "manage_battles",
  // no new battle while you have one open, nor in an archived campaign (William, 2 Dec 2026)
  "start_battle",
] as const;

export type CampaignCapability = (typeof CAMPAIGN_CAPABILITIES)[number];
export type Capabilities<K extends string> = Readonly<Record<K, boolean>>;
export type CampaignCapabilities = Capabilities<CampaignCapability>;

/** Missing payloads and unknown keys read as false: the UI fails closed. */
export function readCapabilities<K extends string>(
  keys: readonly K[],
  raw: unknown
): Capabilities<K> {
  const source = (raw ?? {}) as Partial<Record<string, unknown>>;
  return Object.fromEntries(keys.map((key) => [key, source[key] === true])) as Capabilities<K>;
}

/** The flags of a campaign payload (every flag false without one). */
export function campaignCapabilities(
  campaign: Pick<CampaignSummary, "capabilities"> | null | undefined
): CampaignCapabilities {
  return readCapabilities(CAMPAIGN_CAPABILITIES, campaign?.capabilities);
}

/** The viewer's flags from the cached campaign detail (the layout's query). */
export function useCampaignCapabilities(
  campaignId: number,
  options: { read?: boolean } = {}
): CampaignCapabilities {
  const { data } = useCampaignQuery(campaignId, options);
  const raw = data?.capabilities;
  return useMemo(() => readCapabilities(CAMPAIGN_CAPABILITIES, raw), [raw]);
}

/**
 * Whether the viewer may edit a catalogue entry here: the campaign's own (a version too) with
 * `edit_catalogue`; a book entry, whose edit makes the campaign's version, only with
 * `edit_book_catalogue` (never in a workshop).
 */
export function canEditEntry(
  capabilities: CampaignCapabilities,
  entry: { campaign_id?: number | null }
) {
  return entry.campaign_id != null ? capabilities.edit_catalogue : capabilities.edit_book_catalogue;
}

/**
 * Whether the viewer may remove this member (decision 1, as `services/removal.check_may_remove`
 * rules): nobody removes the owner, the owner removes anyone else (admins included), and admins
 * remove players. `remove_members` says the viewer may remove anyone at all.
 */
export function canRemoveMember(
  campaign: Pick<CampaignSummary, "role" | "capabilities">,
  member: Pick<CampaignMember, "role">
) {
  if (!campaignCapabilities(campaign).remove_members || member.role === "owner") {
    return false;
  }
  return member.role === "player" || campaign.role === "owner";
}

/**
 * An archived campaign is read-only for everyone (decision 5): writes no capability names (a new
 * battle, a chat message, an encampment) hide while it is.
 */
export function isArchived(campaign: Pick<CampaignSummary, "archived_at"> | null | undefined) {
  return Boolean(campaign?.archived_at);
}
