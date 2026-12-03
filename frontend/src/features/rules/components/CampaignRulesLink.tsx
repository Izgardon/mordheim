import { ScrollText } from "lucide-react";

import OverviewLink from "@/features/campaigns/components/overview/OverviewLink";

import { useCampaignCharts, useCampaignRules } from "../api/rule-queries";

/**
 * The link to the Campaign rules page under the overview's info bar (William, 19 Nov 2026: "in
 * campaign page let us just link to that page rather than show the rules there"), its name on one
 * line and nothing under it (William, 25 Nov 2026); nothing at all while the campaign has no rules
 * or charts and the reader cannot add any.
 */
export default function CampaignRulesLink({
  campaignId,
  canManage,
}: {
  campaignId: number;
  canManage: boolean;
}) {
  const rules = useCampaignRules(campaignId).data ?? [];
  const charts = useCampaignCharts(campaignId).data ?? [];
  if (!rules.length && !charts.length && !canManage) return null;

  return (
    <OverviewLink
      to={`/campaigns/${campaignId}/campaign-rules`}
      label="Campaign rules"
      icon={ScrollText}
      region="Campaign rules and charts"
    />
  );
}
