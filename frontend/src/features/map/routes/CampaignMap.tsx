import { useOutletContext } from "react-router-dom";

import { TitleRule } from "@/components/ui/section-title";
import { campaignCapabilities } from "@/features/campaigns/capabilities";
import CampaignMasthead from "@/features/campaigns/components/masthead/CampaignMasthead";
import type { CampaignLayoutContext } from "@/features/campaigns/routes/CampaignLayout";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

import MapExplorer from "../components/MapExplorer";

/**
 * The campaign map (`/campaigns/:id/map`; William, 30 Nov 2026): the city's districts on its
 * picture, the map's own rules above it, the roads between them and who holds each. Every member
 * reads it and takes districts for his warband; those with `manage_map` edit it.
 */
export default function CampaignMap() {
  const { campaign } = useOutletContext<CampaignLayoutContext>();
  const isMobile = useMediaQuery("(max-width: 960px)");
  if (!campaign)
    return <p className="text-sm text-muted-foreground">No record of this campaign.</p>;

  return (
    <CampaignMasthead
      campaignId={campaign.id}
      className={cn(isMobile ? "gap-3 pb-4" : "gap-5 pb-8")}
    >
      {isMobile ? null : (
        <header className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
            Campaign
          </span>
          <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head">
            Campaign map
          </h1>
          <TitleRule />
        </header>
      )}
      {campaign.enable_map ? (
        <MapExplorer
          campaignId={campaign.id}
          canManage={campaignCapabilities(campaign).manage_map}
          canManageRules={campaignCapabilities(campaign).manage_campaign_rules}
          isMobile={isMobile}
        />
      ) : (
        <p className="m-0 border border-border bg-surface px-4 py-5 text-sm text-text2">
          The map is switched off for this campaign.
        </p>
      )}
    </CampaignMasthead>
  );
}
