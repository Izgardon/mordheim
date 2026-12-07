import { Suspense, useMemo } from "react";
import { Navigate, Outlet, useParams } from "react-router-dom";

import CampaignLoadError from "@/features/campaigns/components/layout/CampaignLoadError";
import { isCampaignId, useCampaignQuery } from "@/features/campaigns/hooks/useCampaignQuery";
import type { CampaignLayoutContext } from "@/features/campaigns/routes/CampaignLayout";
import { OwnWordsContext, WORKSHOP_WORDS } from "@/features/reference/own-words";
import WarbandSkeleton from "@/features/warbands/components/page/WarbandSkeleton";
import SitePage from "@/layouts/shell/SitePage";
import { getErrorMessage } from "@/lib/get-error-message";

import WorkshopTop from "../components/WorkshopTop";

const NOTHING = () => undefined;

/**
 * My workshop (apps/workshop): its warbands, its lists and My content, each page in Home's frame
 * with the workshop's nav (`WorkshopTop`: none on a warband's or list's own page) and no campaign
 * shell (no rail, battles, notices or tools). The pages inside read the workshop as their
 * campaign, as a campaign's pages do, naming its own entries the player's (`WORKSHOP_WORDS`); a
 * campaign's id here goes back to the campaign.
 */
export default function WorkshopLayout() {
  const { id } = useParams();
  const workshopId = Number(id);
  const query = useCampaignQuery(workshopId);
  const workshop = query.data ?? null;
  const context = useMemo<CampaignLayoutContext>(
    () => ({
      campaign: workshop,
      setBattleMenuActions: NOTHING,
      setBattleRules: NOTHING,
      openTool: NOTHING,
      openBattleDialog: NOTHING,
    }),
    [workshop]
  );

  if (isCampaignId(workshopId) && query.isPending) {
    return (
      <SitePage>
        <WorkshopTop workshopId={workshopId} loading />
        <WarbandSkeleton />
      </SitePage>
    );
  }
  if (!workshop) {
    return (
      <CampaignLoadError
        message={
          query.error
            ? getErrorMessage(query.error, "Unable to load it")
            : "No record of that workshop."
        }
        onRetry={isCampaignId(workshopId) ? () => void query.refetch() : undefined}
      />
    );
  }
  if (workshop.kind !== "workshop") {
    return <Navigate to={`/campaigns/${workshop.id}`} replace />;
  }
  return (
    <SitePage>
      <WorkshopTop workshopId={workshop.id} />
      <OwnWordsContext.Provider value={WORKSHOP_WORDS}>
        <Suspense fallback={<WarbandSkeleton />}>
          <Outlet context={context} />
        </Suspense>
      </OwnWordsContext.Provider>
    </SitePage>
  );
}
