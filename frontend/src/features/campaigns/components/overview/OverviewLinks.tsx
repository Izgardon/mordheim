import { BookOpenText, MapPinned, Tent } from "lucide-react";

import CampaignRulesLink from "@/features/rules/components/CampaignRulesLink";

import type { CampaignSummary } from "../../types/campaign-types";
import OverviewLink from "./OverviewLink";
import { overviewLinks } from "./overview-layout";

/**
 * The overview's way to the campaign rules, the scenarios, and the encampments and the map while
 * their pages are on (William, 2 Dec 2026: "The encampments and map could be similar buttons to
 * rules and scenarios").
 */
export default function OverviewLinks({
  campaign,
  canManageRules,
  isMobile,
}: {
  campaign: CampaignSummary;
  canManageRules: boolean;
  isMobile: boolean;
}) {
  const base = `/campaigns/${campaign.id}`;
  return (
    <div data-testid="overview-links" className={overviewLinks(isMobile)}>
      <CampaignRulesLink campaignId={campaign.id} canManage={canManageRules} />
      <OverviewLink to={`${base}/scenarios`} label="Scenarios" icon={BookOpenText} />
      {campaign.enable_encampments ? (
        <OverviewLink to={`${base}/encampments`} label="Encampments" icon={Tent} />
      ) : null}
      {campaign.enable_map ? (
        <OverviewLink to={`${base}/map`} label="Campaign map" icon={MapPinned} />
      ) : null}
    </div>
  );
}
