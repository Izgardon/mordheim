import { useLocation, useOutletContext, useParams, useSearchParams } from "react-router-dom";

import { SectionHead, TitleRule } from "@/components/ui/section-title";
import { SkeletonHeading, SkeletonPage } from "@/components/ui/skeleton";
import { useYourOpenBattles } from "@/features/battles/hooks/useOpenCampaignBattles";
import { getErrorMessage } from "@/lib/get-error-message";
import { useMediaQuery } from "@/lib/use-media-query";

import { useCampaignBattleHistory } from "../api/campaign-queries";
import BattleButton from "../components/overview/BattleButton";
import BattleRows from "../components/overview/BattleRows";
import { BattleRowsBones } from "../components/overview/BattlesSkeleton";
import OverviewNotices from "../components/overview/OverviewNotices";
import YourOpenBattles from "../components/overview/YourOpenBattles";
import { campaignCapabilities, isArchived } from "../capabilities";
import { useNeedsWarband } from "../components/layout/NoWarbandBanner";
import type { CampaignLayoutContext } from "./CampaignLayout";

/**
 * The All battles page (design E's rows; the overview's All battles, a phone's View full battle
 * logs, no longer the rail's: William, 29 Nov 2026): every ended battle, newest first, each
 * opening to its whole record (BattleRecord: turn by turn, then its aftermath) and its moments.
 * At its top Start battle, or the way to your battle while you have one; your open battles listed
 * when you have several; results to answer above the rows.
 */
export default function Battles() {
  const { id } = useParams();
  const campaignId = Number(id);
  const linkedId = Number(useSearchParams()[0].get("battle")) || null;
  const { campaign, openBattleDialog } = useOutletContext<CampaignLayoutContext>();
  const isMobile = useMediaQuery("(max-width: 960px)");
  const history = useCampaignBattleHistory(campaignId);
  const battles = history.data ?? [];
  const yourBattles = useYourOpenBattles(campaignId).battles;
  const yourBattle = yourBattles[0] ?? null;
  // with no warband yet, the banner's Raise your warband is the main action
  const needsWarband = useNeedsWarband(campaign, useLocation().pathname);
  // an archived campaign takes no new battles
  const battleButton =
    yourBattle || (campaign && !isArchived(campaign)) ? (
      <BattleButton
        battle={yourBattle}
        onStartBattle={() => openBattleDialog("start_battle")}
        quiet={needsWarband}
        icon={!isMobile}
        className={isMobile ? "min-h-12 w-full" : "min-w-[168px]"}
      />
    ) : null;

  return (
    <div className="flex flex-col gap-6 pb-14 max-[960px]:gap-3">
      {isMobile ? (
        battleButton
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
              {campaign?.name}
            </span>
            <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head">
              Battles
            </h1>
            <TitleRule />
          </div>
          {battleButton}
        </header>
      )}
      <YourOpenBattles campaignId={campaignId} battles={yourBattles} />
      <OverviewNotices
        campaignId={campaignId}
        managesBattles={campaignCapabilities(campaign).manage_battles}
      />
      {history.isPending ? (
        // the title's count is a skeleton too while the rows load: not "0 battles fought"
        <SkeletonPage label="Loading the battles" className="flex flex-col gap-6 max-[960px]:gap-3">
          <SkeletonHeading />
          <BattleRowsBones isMobile={isMobile} />
        </SkeletonPage>
      ) : (
        <>
          <SectionHead
            title="Every battle"
            aside={
              // none fought: the empty line under it says so
              battles.length ? (
                <span className="text-[13px] text-faint">
                  {battles.length} {battles.length === 1 ? "battle" : "battles"} fought
                </span>
              ) : null
            }
          />
          {history.error ? (
            <p className="m-0 text-sm text-danger">{getErrorMessage(history.error)}</p>
          ) : (
            <BattleRows
              battles={battles}
              campaignId={campaignId}
              isMobile={isMobile}
              record
              linkedId={linkedId}
            />
          )}
        </>
      )}
    </div>
  );
}
