/**
 * The campaign type (William, 10 Dec 2026): how a campaign is won, kept apart from the other
 * settings on the creation form and in Settings. Neither is a normal campaign; both may be on,
 * warned that they contradict.
 */
export const CAMPAIGN_TYPES = [
  {
    key: "enable_campaign_points",
    label: "Campaign points",
    line: "Each warband follows a plot and earns campaign points towards it. The first to complete its plot wins.",
  },
  {
    key: "enable_map",
    label: "Campaign map",
    line: "Warbands fight over the districts of Mordheim on a shared map, winning footholds and holding ground.",
  },
] as const;

export type CampaignTypeKey = (typeof CAMPAIGN_TYPES)[number]["key"];

export const NORMAL_CAMPAIGN = "A normal campaign, won by victory conditions of your own.";

export const BOTH_TYPES_WARNING =
  "Campaign points and the map each decide the winner their own way, so they contradict. Feel free to make it work.";

/** What the type picked means: a line for each one on (the normal line for none) and the warning for both. */
export type CampaignTypeOn = Partial<Record<CampaignTypeKey, boolean | null>>;

export function campaignTypeText(on: CampaignTypeOn) {
  const picked = CAMPAIGN_TYPES.filter((type) => Boolean(on[type.key]));
  return {
    lines: picked.length ? picked.map((type) => type.line) : [NORMAL_CAMPAIGN],
    warning: picked.length === CAMPAIGN_TYPES.length ? BOTH_TYPES_WARNING : "",
  };
}
