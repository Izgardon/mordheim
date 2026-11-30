import { useState, type ReactNode } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { GameIcon } from "@/components/ui/game-icons";
import { SectionHead } from "@/components/ui/section-title";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useYourOpenBattles } from "@/features/battles/hooks/useOpenCampaignBattles";
import OpenBounties from "@/features/bounties/components/OpenBounties";
import CampaignRulesLink from "@/features/rules/components/CampaignRulesLink";
import ScenariosLink from "@/features/scenarios/components/ScenariosLink";
import { useMediaQuery } from "@/lib/use-media-query";
import { queryKeys } from "@/lib/query-keys";
import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

import { useCampaignBattleHistory, useCampaignPlayers } from "../api/campaign-queries";
import { campaignCapabilities } from "../capabilities";
import AllBattlesLink from "../components/overview/AllBattlesLink";
import BattleRows from "../components/overview/BattleRows";
import Chronicle from "../components/overview/Chronicle";
import { exportCampaign } from "../components/overview/export-campaign";
import { buildStandings, buildStats } from "../components/overview/overview-data";
import OverviewHeader from "../components/overview/OverviewHeader";
import OverviewNotices from "../components/overview/OverviewNotices";
import OverviewSkeleton from "../components/overview/OverviewSkeleton";
import {
  OVERVIEW_ASIDE,
  OVERVIEW_BODY,
  OVERVIEW_DIVIDED,
  OVERVIEW_MAIN,
} from "../components/overview/overview-layout";
import ReadinessBar from "../components/overview/ReadinessBar";
import StandingsTable from "../components/overview/StandingsTable";
import type { CampaignChronicleEntry } from "../types/campaign-types";
import type { CampaignLayoutContext } from "./CampaignLayout";

const TABS = [
  { id: "standings", label: "Standings" },
  { id: "chronicle", label: "Chronicle" },
  { id: "battles", label: "Battles" },
  { id: "bounties", label: "Bounties" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const RECENT = 5;

function Section({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={cn("flex flex-col gap-3", className)}>
      <SectionHead title={title} aside={aside} />
      {children}
    </section>
  );
}

/**
 * The campaign overview (design E): who is ready (in the web bar), Start battle and Report a
 * result, the stats with the campaign rules under them (William, 8 Nov 2026), the standings, the
 * latest battles with their moments, the chronicle and the open bounties; what waits on you (stuck
 * battles, results to answer) above the stats. While you have a battle, Start battle takes you
 * there. On a phone the sections are tabs, Standings first.
 */
export default function Overview() {
  const { id } = useParams();
  const campaignId = Number(id);
  const { campaign, openBattleDialog } = useOutletContext<CampaignLayoutContext>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isMobile = useMediaQuery("(max-width: 960px)");
  const playersQuery = useCampaignPlayers(campaignId);
  const historyQuery = useCampaignBattleHistory(campaignId);
  const yourBattle = useYourOpenBattles(campaignId).battles[0] ?? null;
  const players = playersQuery.data ?? [];
  const history = historyQuery.data ?? [];
  const [tab, setTab] = useState<Tab>("standings");
  // a phone's tab change keeps the tab bar at the top of the screen, not the page's top
  const tabs = useTabScroll();
  if (!campaign)
    return <p className="text-sm text-muted-foreground">No record of this campaign.</p>;
  if (playersQuery.isLoading || historyQuery.isLoading) return <OverviewSkeleton />;

  const standings = buildStandings(players, history);
  const capabilities = campaignCapabilities(campaign);
  const battlesHref = `/campaigns/${campaignId}/battles`;
  const standingsTable = (
    <StandingsTable
      rows={standings}
      campaignId={campaignId}
      userId={user?.id}
      isMobile={isMobile}
      showCampaignPoints={Boolean(campaign.enable_campaign_points)}
    />
  );
  const recent = (
    <BattleRows
      battles={history.slice(0, RECENT)}
      campaignId={campaignId}
      isMobile={isMobile}
      closed
    />
  );
  // the web's only way to the All battles page, the rail having none (William, 29 Nov 2026: "make
  // sure there is a link in overview page on web")
  const allLink = (
    <Link to={battlesHref} className="text-[13px] font-semibold text-accent-text">
      All battles
    </Link>
  );
  const onExport = () =>
    exportCampaign(
      campaign,
      standings,
      history,
      queryClient.getQueryData<CampaignChronicleEntry[]>(
        queryKeys.campaign.chronicle(campaignId, "all")
      ) ?? []
    );
  const stats = (
    <dl
      className={cn(
        "m-0 border-y border-line",
        // a phone's four sit as wide as their labels (Wyrdstone never runs on); icons go under 360 px
        isMobile
          ? "flex justify-between gap-x-3"
          : "grid [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]"
      )}
    >
      {buildStats(players, history, campaign.default_resource_name)
        .filter((stat) => !isMobile || stat.short)
        .map((stat) => (
          <div
            key={stat.k}
            className={cn("flex min-w-0 flex-col gap-0.5", isMobile ? "py-2.5" : "py-3.5 pr-4")}
          >
            <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-faint max-[960px]:text-[10px] max-[960px]:tracking-[0.1em] max-[359px]:[&>svg]:hidden">
              <GameIcon name={stat.icon} className="h-3.5 w-3.5 shrink-0 text-accent-text" />
              <span className="truncate">{isMobile ? stat.short : stat.k}</span>
            </dt>
            <dd
              className={cn(
                "m-0 font-display font-semibold text-head",
                isMobile ? "text-xl" : "text-[26px]"
              )}
            >
              {stat.v}
            </dd>
          </div>
        ))}
    </dl>
  );

  return (
    <div className={cn("flex flex-col", isMobile ? "gap-3 pb-6" : "gap-[26px] pb-14")}>
      {/* the web's is in the bar (CampaignLayout) */}
      {isMobile ? <ReadinessBar players={players} userId={user?.id} isMobile /> : null}
      <OverviewHeader
        campaign={campaign}
        isMobile={isMobile}
        battle={yourBattle}
        onStartBattle={() => openBattleDialog("start_battle")}
        onReportResult={() => openBattleDialog("report_result")}
        onExport={onExport}
      />
      <OverviewNotices campaignId={campaignId} managesBattles={capabilities.manage_battles} />
      {stats}
      {/* side by side on a phone, half each (William, 25 Nov 2026); either alone takes the row */}
      <div
        data-testid="overview-links"
        className={cn(isMobile ? "flex gap-3 [&>*]:min-w-0 [&>*]:flex-1" : "flex flex-col")}
      >
        <CampaignRulesLink campaignId={campaignId} canManage={capabilities.manage_campaign_rules} />
        <ScenariosLink campaignId={campaignId} />
        {/* a phone's is its Battles tab's View full battle logs */}
        {isMobile ? null : <AllBattlesLink campaignId={campaignId} />}
      </div>
      {isMobile ? (
        <>
          <div
            ref={tabs.barRef}
            role="tablist"
            aria-label="Campaign"
            className="grid grid-cols-4 border-b border-line"
          >
            {TABS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={tab === entry.id}
                onClick={() => {
                  tabs.pick();
                  setTab(entry.id);
                }}
                className={cn(
                  "-mb-px min-h-11 border-b-2 text-[13px] font-bold",
                  tab === entry.id
                    ? "border-primary text-head"
                    : "border-transparent text-muted-foreground"
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
          {tab === "standings" ? standingsTable : null}
          {tab === "chronicle" ? (
            <Chronicle campaignId={campaignId} isMobile heading={false} />
          ) : null}
          {tab === "bounties" ? (
            <OpenBounties campaignId={campaignId} isMobile heading={false} />
          ) : null}
          {tab === "battles" ? (
            <>
              {/* a proper button above the table (William, 25 Nov 2026) */}
              <Button asChild variant="secondary" className="min-h-11 w-full">
                <Link to={battlesHref}>View full battle logs</Link>
              </Button>
              {recent}
            </>
          ) : null}
        </>
      ) : (
        <div className={OVERVIEW_BODY}>
          <div className={OVERVIEW_MAIN}>
            <Section title="Standings">{standingsTable}</Section>
            <Section title="Battles" aside={allLink} className={OVERVIEW_DIVIDED}>
              {recent}
            </Section>
          </div>
          <aside className={OVERVIEW_ASIDE}>
            {/* the chronicle scrolls inside its own box, so the bounties under it stay in reach */}
            <Chronicle campaignId={campaignId} isMobile={false} />
            <OpenBounties campaignId={campaignId} isMobile={false} />
          </aside>
        </div>
      )}
    </div>
  );
}
