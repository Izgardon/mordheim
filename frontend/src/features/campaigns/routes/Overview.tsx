import { useState, type ReactNode } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { BookOpenText, MapPinned, Swords, Tent } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHead } from "@/components/ui/section-title";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useYourOpenBattles } from "@/features/battles/hooks/useOpenCampaignBattles";
import OpenBounties from "@/features/bounties/components/OpenBounties";
import CampaignRulesLink from "@/features/rules/components/CampaignRulesLink";
import { useMediaQuery } from "@/lib/use-media-query";
import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

import { useCampaignBattleHistory, useCampaignPlayers } from "../api/campaign-queries";
import { campaignCapabilities } from "../capabilities";
import BattleRows from "../components/overview/BattleRows";
import Chronicle from "../components/overview/Chronicle";
import { buildStandings } from "../components/overview/overview-data";
import OverviewHeader from "../components/overview/OverviewHeader";
import OverviewLink from "../components/overview/OverviewLink";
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
 * The campaign overview (design E): the battle turn and who is ready (in the web bar), Start
 * battle and Report a result, the links to the campaign rules, the scenarios, and the encampments
 * and the map while their pages are on (William, 2 Dec 2026: "The encampments and map could be
 * similar buttons to rules and scenarios"), the standings, the latest battles with their moments,
 * the chronicle and the open bounties; what waits on you (stuck battles, results to answer) above
 * the links. While you have a battle, Start battle takes you there. On a phone the sections are
 * tabs, Standings first.
 */
export default function Overview() {
  const { id } = useParams();
  const campaignId = Number(id);
  const { campaign, openBattleDialog } = useOutletContext<CampaignLayoutContext>();
  const { user } = useAuth();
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
  return (
    <div className={cn("flex flex-col", isMobile ? "gap-3 pb-6" : "gap-[26px] pb-14")}>
      {/* the web's is in the bar (CampaignLayout) */}
      {isMobile ? (
        <ReadinessBar
          players={players}
          battleTurn={campaign.battle_turn}
          userId={user?.id}
          isMobile
        />
      ) : null}
      <OverviewHeader
        campaign={campaign}
        isMobile={isMobile}
        battle={yourBattle}
        canStartBattle={capabilities.start_battle}
        onStartBattle={() => openBattleDialog("start_battle")}
        onReportResult={() => openBattleDialog("report_result")}
      />
      <OverviewNotices campaignId={campaignId} managesBattles={capabilities.manage_battles} />
      {/* two to a row on a phone (William, 25 Nov 2026), one left over taking the row; one row on the web */}
      <div
        data-testid="overview-links"
        className={cn(
          isMobile
            ? "grid grid-cols-2 gap-x-3 [&>*:last-child:nth-child(odd)]:col-span-2 [&>*]:min-w-0"
            : "grid gap-x-4 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]"
        )}
      >
        <CampaignRulesLink campaignId={campaignId} canManage={capabilities.manage_campaign_rules} />
        <OverviewLink
          to={`/campaigns/${campaignId}/scenarios`}
          label="Scenarios"
          icon={BookOpenText}
        />
        {campaign.enable_encampments ? (
          <OverviewLink
            to={`/campaigns/${campaignId}/encampments`}
            label="Encampments"
            icon={Tent}
          />
        ) : null}
        {campaign.enable_map ? (
          <OverviewLink to={`/campaigns/${campaignId}/map`} label="Campaign map" icon={MapPinned} />
        ) : null}
        {/* a phone's is its Battles tab's View full battle logs */}
        {/* the web's way to All battles, the rail having none (William, 29 Nov 2026: "make sure
            there is a link in overview page on web") */}
        {isMobile ? null : <OverviewLink to={battlesHref} label="All battles" icon={Swords} />}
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
