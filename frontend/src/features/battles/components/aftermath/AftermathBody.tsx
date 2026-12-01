import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import type { PostgameBattle } from "@/features/battles/hooks/usePostgameBattle";
import { usePostgameDraft, type PostgameDraft } from "@/features/battles/hooks/usePostgameDraft";
import type { BattleParticipant, BattleState } from "@/features/battles/types/battle-types";
import { numberedOr } from "@/features/battles/utils/battle-number";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { useCampaignExplorationChart } from "@/features/exploration/api/exploration-queries";
import type { FoundPlace } from "@/features/exploration/utils/places-found";
import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

import AftermathAside, { opponentsOf, resultText } from "./AftermathAside";
import { AFTERMATH_BODY, AFTERMATH_MAIN } from "./aftermath-layout";
import { receivedLine } from "./aftermath-locks";
import { STEP_PARAM, stepChips, stepFromParam } from "./aftermath-tabs";
import AftermathHeader, { AFTERMATH_TABS, type AftermathTab } from "./AftermathHeader";
import AftermathMenu from "./AftermathMenu";
import AftermathNav from "./AftermathNav";
import { AftermathReadOnly } from "./aftermath-read-only";
import { robbedLosses } from "./aftermath-robbed";
import { upkeepGold } from "./lock-prompt";
import { talentContext } from "./talent-context";
import AftermathSkeleton from "./AftermathSkeleton";
import { buildStatChangeRows, withKeptStats } from "./aftermath-stats";
import { buildXpRows } from "./aftermath-xp";
import { exploreWhy, useExploreWhy } from "./explore-why";
import ExperienceTab from "./ExperienceTab";
import ExploreTab from "./ExploreTab";
import FindsCard from "./FindsCard";
import InjuriesTab from "./InjuriesTab";
import PlaceRollPanel from "./PlaceRollPanel";
import ResultsBanner from "./ResultsBanner";
import SettledNote from "./SettledNote";
import StatChangesCard from "./StatChangesCard";

type AftermathBodyProps = {
  campaign: CampaignSummary | null;
  battle: PostgameBattle;
  battleState: BattleState;
  me: BattleParticipant;
  isMobile: boolean;
};

/**
 * Over a step already applied, which is view only (William, 29 Nov 2026): where to change what it
 * gave the warband now.
 */
function settled(tab: AftermathTab, locks: PostgameDraft["locks"]) {
  if (tab === "injuries" && locks.injuries) return "Locked in. Change a unit on their card.";
  if (tab === "xp" && locks.xp) return "Locked in. Change a unit on their card.";
  if (tab === "explore" && locks.explore) {
    return `${receivedLine(locks.received)} went to your warband. Sell or move an item from the stash, and change gold in the warband's ledger.`;
  }
  return null;
}

/** The Aftermath of a loaded battle (design E): three tabs, each applied when you leave it. */
export default function AftermathBody({
  campaign,
  battle,
  battleState,
  me,
  isMobile,
}: AftermathBodyProps) {
  const campaignId = battleState.battle.campaign_id;
  const postgame = usePostgameDraft({
    campaignId,
    battleId: battleState.battle.id,
    battle,
    battleState,
    participant: me,
  });
  // the campaign's chart: its places and their rules text, which no broadcast carries (apps/exploration)
  const { data: chart } = useCampaignExplorationChart(campaignId);
  // the tab is the URL's `?step=` (the warband page's chips open one), open only once the step
  // before it is done (William, 29 Nov 2026)
  const [params, setParams] = useSearchParams();
  const tab: AftermathTab = stepFromParam(params.get(STEP_PARAM), postgame.locks);
  const setTab = (next: AftermathTab) => {
    const changed = new URLSearchParams(params);
    changed.set(STEP_PARAM, next);
    setParams(changed, { replace: true });
  };
  const tabs = useTabScroll();
  // a tab keeps the tab bar at the top of the screen; Next and Back land at the step's start
  const pick = (next: AftermathTab) => {
    tabs.pick();
    setTab(next);
  };
  const step = (next: AftermathTab) => {
    tabs.reveal();
    setTab(next);
  };
  const [reading, setReading] = useState<{ found: FoundPlace | null; open: boolean }>({
    found: null,
    open: false,
  });
  const navigate = useNavigate();
  const { drafting, explore } = postgame;
  const { draft, persistDraft } = drafting;
  const warbandPath = `/campaigns/${campaignId}/warband`;
  const result = resultText(battleState, me.warband.id, me.declared_result);
  const heroesOnFeet = Object.values(draft?.unit_results ?? {}).filter(
    (entry) => entry.unit_kind === "hero" && !entry.out_of_action
  ).length;
  // the words are held from the moment the draft is loaded and the dice are in, never before it
  const why = useExploreWhy(
    explore.rolled && draft !== null,
    exploreWhy(heroesOnFeet, result.startsWith("Won"))
  );
  if (!draft || !explore.exploration) {
    return <AftermathSkeleton />;
  }
  const save = (next: typeof draft) => void persistDraft(next);
  const index = AFTERMATH_TABS.findIndex((entry) => entry.id === tab);
  const opponents = opponentsOf(battleState, me);
  const subtitle = [
    `${result}${opponents.length ? ` against ${opponents.join(", ")}` : ""}`,
    isMobile ? null : battleState.battle.scenario,
  ]
    .filter(Boolean)
    .join(" · ");

  const note = settled(tab, postgame.locks);
  const robbed = robbedLosses(draft, postgame.sheet);
  const content =
    tab === "injuries" ? (
      <InjuriesTab
        draft={draft}
        roster={battle.roster}
        rules={battleState.rules}
        suggestion={battleState.suggested_postbattle}
        isMobile={isMobile}
        robbed={robbed}
        onChange={save}
      />
    ) : tab === "xp" ? (
      <>
        <StatChangesCard
          rows={buildStatChangeRows(draft, battle.roster, me.unit_information_json)}
          onKeep={(row, keep) => save(withKeptStats(draft, row, keep))}
        />
        <ExperienceTab
          draft={draft}
          rows={buildXpRows(
            draft,
            postgame.sheet,
            campaign,
            battleState.suggested_postbattle,
            postgame.locks.xp
          )}
          isMobile={isMobile}
          talent={talentContext(campaignId, me.warband.id, postgame.sheet, campaign, draft)}
          onChange={save}
        />
      </>
    ) : (
      <>
        <ExploreTab
          explore={explore}
          chart={chart}
          resources={postgame.sheet ? postgame.resources : undefined}
          why={why}
          isMobile={isMobile}
          onReadAndRoll={(found) => setReading({ found, open: true })}
        />
        <FindsCard
          campaignId={campaignId}
          drafting={drafting}
          isMobile={isMobile}
          settled={postgame.locks.explore}
        />
      </>
    );
  const back = () => (index > 0 ? step(AFTERMATH_TABS[index - 1].id) : undefined);
  const next = AFTERMATH_TABS[index + 1];
  const go = () => (next ? step(next.id) : navigate(warbandPath));
  const readOnly = postgame.locks.applied.includes(tab);
  const hirelingIds = (postgame.sheet?.hirelings ?? []).map((unit) => unit.id);
  // Next applies the step it leaves, there and then (William, 18 Nov 2026); it stays put if that
  // fails, so the error is read where the numbers are. The last one finishes his post-game, with
  // its upkeep (William, 29 Nov 2026), and After the battle waits on the warband page.
  const nav = (
    <AftermathNav
      tab={tab}
      locked={readOnly}
      busy={postgame.applyingStep !== null || drafting.isSavingDraft}
      applying={postgame.applyingStep !== null}
      upkeepGold={upkeepGold(draft, hirelingIds)}
      robbed={robbed}
      isMobile={isMobile}
      warbandPath={warbandPath}
      onBack={back}
      onGo={go}
      onApply={async () => {
        if (await postgame.applyStep(tab)) go();
      }}
    />
  );

  return (
    <div className={cn("flex flex-col", isMobile ? "gap-3 pb-24" : "gap-7")}>
      <AftermathHeader
        kicker={`${me.warband.name} · Post battle`}
        title={numberedOr(battleState.battle.number, "After battle", "After the battle")}
        subtitle={subtitle}
        saving={drafting.isSavingDraft}
        error={drafting.draftError}
        tab={tab}
        onTab={pick}
        steps={stepChips(
          postgame.locks,
          `/campaigns/${campaignId}/battles/${battleState.battle.id}/postbattle`
        )}
        tabsRef={tabs.barRef}
        warbandPath={warbandPath}
        isMobile={isMobile}
        menu={<AftermathMenu battle={battle} battleState={battleState} />}
      />
      <div className={AFTERMATH_BODY}>
        <div className={AFTERMATH_MAIN}>
          <ResultsBanner state={battleState} results={postgame.results} />
          {drafting.draftError ? (
            <p className="m-0 text-sm text-danger">{drafting.draftError}</p>
          ) : null}
          {note ? <SettledNote>{note}</SettledNote> : null}
          <AftermathReadOnly.Provider value={readOnly}>{content}</AftermathReadOnly.Provider>
          {isMobile ? null : nav}
        </div>
        {isMobile ? null : <AftermathAside state={battleState} me={me} draft={draft} />}
      </div>
      {isMobile ? (
        <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-rail px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] pt-2.5">
          {nav}
        </footer>
      ) : null}
      <PlaceRollPanel
        key={reading.found?.place.name}
        campaignId={campaignId}
        found={reading.found}
        open={reading.open}
        onOpenChange={(open) => setReading((now) => ({ ...now, open }))}
      />
    </div>
  );
}
