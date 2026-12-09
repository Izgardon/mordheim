import { useLayoutEffect } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { TitleRule } from "@/components/ui/section-title";
import { scrollPageToTop } from "@/components/ScrollToTop";
import { useAppStore } from "@/stores/app-store";
import { useMediaQuery } from "@/lib/use-media-query";
import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

import { useArchivedCatalogue } from "@/features/catalogue/archived/archived-queries";

import { campaignCapabilities, isArchived } from "../capabilities";
import ArchivedSection from "../components/settings/ArchivedSection";
import BattlesSection from "../components/settings/BattlesSection";
import CampaignSection from "../components/settings/CampaignSection";
import EndedBattles from "../components/settings/EndedBattles";
import FeedbackReportCard from "../components/settings/FeedbackReportCard";
import JoinCode from "../components/settings/JoinCode";
import PlayersSection from "../components/settings/PlayersSection";
import { sectionFromUrl, settingsSections, type SectionId } from "../components/settings/sections";
import WarbandSection from "../components/settings/WarbandSection";
import type { CampaignSummary } from "../types/campaign-types";
import type { CampaignLayoutContext } from "./CampaignLayout";

function SectionBody({ id, campaign }: { id: SectionId; campaign: CampaignSummary }) {
  const { warband } = useAppStore();
  switch (id) {
    case "campaign":
      return <CampaignSection campaign={campaign} />;
    case "players":
      return <PlayersSection campaign={campaign} />;
    case "battles":
      return (
        <div className="flex flex-col gap-4">
          <BattlesSection campaignId={campaign.id} />
          {/* the owner's and admins' (William, 29 Nov 2026: "in settings page changing a result") */}
          {campaignCapabilities(campaign).change_results ? (
            <EndedBattles campaignId={campaign.id} />
          ) : null}
        </div>
      );
    case "warband":
      return <WarbandSection campaign={campaign} />;
    case "archived":
      return <ArchivedSection campaign={campaign} />;
    case "feedback":
      return (
        <FeedbackReportCard
          campaignId={campaign.id}
          campaignName={campaign.name}
          warbandId={warband?.campaign_id === campaign.id ? warband.id : undefined}
          warbandName={warband?.campaign_id === campaign.id ? warband.name : undefined}
        />
      );
  }
}

/**
 * Campaign settings (design E, built from its primitives): every section today's settings
 * page had, on one page. On the web a section list sits beside the open section; on a phone the
 * list opens each section on its own, with a way back. The open section lives in `?section=`, so
 * the overview's stuck-battles Review and the archived banner link straight to theirs.
 */
export default function CampaignSettings() {
  const { campaign } = useOutletContext<CampaignLayoutContext>();
  const isMobile = useMediaQuery("(max-width: 960px)");
  const [params, setParams] = useSearchParams();
  const capabilities = campaignCapabilities(campaign);
  const archive = useArchivedCatalogue(campaign?.id ?? 0, capabilities.archived_catalogue);
  // the section stays while it is open, so restoring its last entry doesn't move the page
  const archived = Boolean(archive.data?.kinds.length) || params.get("section") === "archived";
  const available = campaign ? settingsSections(capabilities, campaign, { archived }) : [];
  const asked = sectionFromUrl(params, available);
  // The web always shows a section; a phone shows the list until one is picked.
  const current = asked ?? (isMobile ? null : (available[0]?.id ?? null));

  // The web's section list works as tabs: the sections' row stays at the top of the screen. A
  // phone opens a section, and goes back to the list, as a screen of its own, at its top.
  const tabs = useTabScroll();
  useLayoutEffect(() => {
    if (isMobile) scrollPageToTop();
  }, [current, isMobile]);

  if (!campaign)
    return <p className="text-sm text-muted-foreground">No record of this campaign.</p>;

  const open = (id: SectionId | null) => {
    if (!isMobile) tabs.pick();
    setParams(id ? { section: id } : {}, { replace: !isMobile });
  };
  const players = `${campaign.player_count} ${campaign.player_count === 1 ? "player" : "players"}`;
  const kicker = `${campaign.name} · ${players}${isArchived(campaign) ? " · archived" : ""}`;
  const joinCode = (
    <JoinCode campaign={campaign} canRegenerate={capabilities.regenerate_join_code} />
  );

  if (isMobile) {
    if (!current) {
      return (
        <div className="flex flex-col gap-4 pb-6">
          <div className="border border-border bg-surface p-4">{joinCode}</div>
          <nav aria-label="Settings sections" className="border border-border bg-surface">
            <ul className="m-0 list-none p-0">
              {available.map((section) => (
                <li key={section.id} className="border-t border-line first:border-t-0">
                  <button
                    type="button"
                    onClick={() => open(section.id)}
                    className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1 text-[15px] font-bold text-head">
                      {section.label}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      );
    }
    const section = available.find((entry) => entry.id === current);
    return (
      <div className="flex flex-col gap-3 pb-6">
        <button
          type="button"
          onClick={() => open(null)}
          className="flex min-h-11 items-center gap-1 self-start text-sm font-bold text-accent-text"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          All settings
        </button>
        {/* The cards name what they hold; the heading is for screen readers. */}
        <h1 className="sr-only">{section?.label}</h1>
        <SectionBody id={current} campaign={campaign} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 pb-14">
      <header className="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-6">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
            {kicker}
          </span>
          <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head">
            Settings
          </h1>
          <TitleRule />
        </div>
        {joinCode}
      </header>
      <div ref={tabs.barRef} className="flex items-start gap-8">
        <nav aria-label="Settings sections" className="sticky top-6 w-[220px] shrink-0">
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {available.map((section) => {
              const selected = section.id === current;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    aria-current={selected ? "page" : undefined}
                    onClick={() => open(section.id)}
                    className={cn(
                      "flex min-h-10 w-full items-center border-l-2 px-3 text-left text-sm font-bold transition-colors",
                      selected
                        ? "border-primary bg-accent-soft text-head"
                        : "border-transparent text-text2 hover:bg-raised hover:text-head"
                    )}
                  >
                    {section.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {current ? <SectionBody id={current} campaign={campaign} /> : null}
        </div>
      </div>
    </div>
  );
}
