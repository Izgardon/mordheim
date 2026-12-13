import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import OfflineBar from "@/components/offline/OfflineBar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import BattleNotesSheet from "@/features/battles/components/shared/BattleNotesSheet";
import type { PrebattleUnit } from "@/features/battles/components/prebattle/prebattle-types";
import type { BattleScreen as Screen } from "@/features/battles/hooks/useBattleScreen";
import {
  groupShowing,
  sectionsShowing,
  useBufferedStatus,
} from "@/features/battles/hooks/useBufferedStatus";
import { battleNumberLabel } from "@/features/battles/utils/battle-number";
import { campaignCapabilities } from "@/features/campaigns/capabilities";
import type { CampaignLayoutContext } from "@/features/campaigns/routes/CampaignLayout";
import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

import BattleFeed from "./BattleFeed";
import BattleHappenings from "./BattleHappenings";
import RoutTest from "./RoutTest";
import BattleMenuSheet, { type BattleMenuPart } from "./BattleMenuSheet";
import { battleMenu } from "./battle-menu";
import BattleRulesSheet from "./BattleRulesSheet";
import BattleTools, { type BattleTool } from "./BattleTools";
import CombatSheet from "./CombatSheet";
import { combatOptions } from "./combat-options";
import { EndFightSheet, FinishSheet } from "./FinishSheets";
import GearSheet from "./GearSheet";
import JumpScroller from "./JumpScroller";
import KillSheet, { type Killer } from "./KillSheet";
import RoundSheet from "./RoundSheet";
import { NeutralGroupUnits, OtherWarband } from "./SideUnits";
import SideStrip from "./SideStrip";
import UnitNoteSheet, { type NoteTarget } from "./UnitNoteSheet";
import type { GearTab } from "./UnitCardParts";
import WarbandUnits, { type WarbandUnitActions } from "./WarbandUnits";
import AddNeutralGroupSheet from "./AddNeutralGroupSheet";
import AddUnitSheet from "./AddUnitSheet";
import { EditStatsSheet, type EditableUnit } from "./UnitSheets";
import { sideId, type BattleUnitView } from "./battle-units";
import StickyStrip from "./StickyStrip";

type Panel = "menu" | "rules" | "notes" | "edit" | "add" | "neutral" | "cancel" | "end";

/**
 * The battle screen (design E's E-Mobile-Battle). On a phone it fills the screen: the top bar
 * (back, the battle, "Round N · live", Next round), the side strip, the feed and the side's units
 * with Jump over them (`JumpScroller`), and `BattleTools` (Rules, Melee, Dice, Ranged, Menu). On
 * the web: the tools in the header, the strip and cards in the main column, the feed beside them.
 */
export default function BattleScreen({ screen, isMobile }: { screen: Screen; isMobile: boolean }) {
  const { campaign } = useOutletContext<CampaignLayoutContext>();
  const { battle, me, round, sides, sections, feed, canAct, config, items, neutralGroups } = screen;
  const { campaignId, battleId, battleState, rosters } = battle;
  const { participants } = battleState;
  const userId = screen.user?.id;
  const mySide = me ? sideId.warband(me.warband.id) : (sides[0]?.id ?? "");
  const [selected, setSelected] = useState(mySide);
  // on the web the strip scrolls with the page: picking a side keeps it at the top of the screen
  const sideTabs = useTabScroll();
  const side =
    sides.find((entry) => entry.id === selected) ??
    sides.find((entry) => entry.id === mySide) ??
    sides[0];
  const [panel, setPanel] = useState<Panel | null>(null);
  const [addGroupKey, setAddGroupKey] = useState<string | undefined>(undefined);
  const [killer, setKiller] = useState<Killer | null>(null);
  // `theirs`: another warband's unit, so the sheet offers nothing (item use included)
  const [gear, setGear] = useState<{ unit: PrebattleUnit; tab: GearTab; theirs?: boolean } | null>(
    null
  );
  const [combat, setCombat] = useState<"melee" | "ranged" | null>(null);
  const [noteTarget, setNoteTarget] = useState<NoteTarget | null>(null);
  const openNote = (view: BattleUnitView, name = view.unit.displayName) =>
    setNoteTarget({ key: view.unit.key, name, notes: view.info?.notes ?? "" });
  const openTool = (tool: BattleTool) => {
    if (tool === "melee" || tool === "ranged") setCombat(tool);
    else setPanel(tool);
  };
  const panelProps = (which: Panel) => ({
    open: panel === which,
    // closing a sheet leaves alone one opened from it (a new group goes on to Add a unit)
    onOpenChange: (open: boolean) =>
      setPanel((current) => (open ? which : current === which ? null : current)),
  });

  // The next round: an ask from someone else pops up until you agree or say Not yet.
  const request = battleState.battle.round_request ?? null;
  const live = request && request.round === round + 1 ? request : null;
  const requestId = live ? `${live.round}:${live.asked_by}` : "";
  const iAgreed = Boolean(live && userId !== undefined && live.agreed.includes(userId));
  const [roundSheet, setRoundSheet] = useState<"asked" | "incoming" | null>(null);
  const [dismissed, setDismissed] = useState("");
  const incoming = Boolean(live && !iAgreed && canAct && dismissed !== requestId);
  const roundMode = roundSheet ?? (incoming ? "incoming" : null);
  const lastRound = useRef(round);
  useEffect(() => {
    if (round !== lastRound.current) {
      lastRound.current = round;
      setRoundSheet(null);
      toast(`Round ${round} began.`, {
        description: "Knocked down models stood up; stunned ones are knocked down.",
      });
    }
  }, [round]);
  useEffect(() => {
    if (!requestId) setRoundSheet((current) => (current === "incoming" ? null : current));
  }, [requestId]);

  const nextRound = async () => {
    if (!live) {
      const answer = await screen.changeTheRound("ask");
      if (answer && (answer.battle.round ?? 1) === round) setRoundSheet("asked");
      return;
    }
    if (live.asked_by === userId || iAgreed) {
      setRoundSheet("asked");
    } else {
      setDismissed("");
      setRoundSheet("incoming");
    }
  };

  const otherSides = sides.filter((entry) => entry.id !== mySide);
  const pickable = useMemo(
    () => combatOptions(sections, otherSides, rosters),
    [otherSides, rosters, sections]
  );

  const editable: EditableUnit[] = sections
    ? [
        ...[...sections.heroes, ...sections.swords, ...sections.pets, ...sections.temporary].map(
          (view) => ({
            key: view.unit.key,
            name: view.unit.displayName,
            keys: [view.unit.key],
            view,
          })
        ),
        ...sections.groups.map(({ group, members }) => ({
          key: `group:${group.id}`,
          name: `${group.name} (every member)`,
          keys: members.map((member) => member.unit.key),
          view: members[0],
        })),
      ]
    : [];

  const manages = campaignCapabilities(campaign).manage_battles;
  const menu: BattleMenuPart[] = battleMenu({
    canFinishMine: screen.canFinishMine,
    canAct,
    fighting: Boolean(me),
    canEndForEveryone: manages && battleState.battle.status === "active",
    canCancel: screen.canCancelBattle,
  }).map(({ items, ...section }) => ({
    ...section,
    rows: items.map((row) => ({
      ...row,
      onSelect: () => {
        if (row.action === "finish-mine") {
          screen.finishing.setIsOpen(true);
          return;
        }
        if (row.action === "add") setAddGroupKey(undefined);
        setPanel(row.action);
      },
    })),
  }));

  const unitStatus = useBufferedStatus((key, from, to) => screen.setStatus(key, from, to));
  const creatureStatus = useBufferedStatus((key, _from, to) =>
    screen.changeCreature(key, { status: to })
  );
  const killerFor = (name: string, models: BattleUnitView[]) => setKiller({ name, models });
  const myActions: WarbandUnitActions = {
    canAct,
    savingKeys: config.savingUnitKeys,
    onKill: killerFor,
    onStatus: (view) => unitStatus.cycle(view.unit.key, view.status),
    onWounds: (unit, delta) => void config.adjustUnitWounds(unit, delta),
    onDismount: (key, dismounted) => void screen.setDismounted(key, dismounted),
    onNote: (view, name) => openNote(view, name),
    onAdd: () => {
      setAddGroupKey(undefined);
      setPanel("add");
    },
  };
  const openGear = (unit: PrebattleUnit, tab: GearTab, theirs = false) =>
    setGear({ unit, tab, theirs });

  const mine = sections ? (
    <WarbandUnits
      sections={sectionsShowing(sections, unitStatus.statusOf)}
      isMobile={isMobile}
      onOpen={(unit, tab) => openGear(unit, tab)}
      actions={myActions}
      roundMarks={me ? screen.roundMarks.warband(me.warband.id) : undefined}
    />
  ) : (
    <p className="m-0 text-sm text-muted-foreground">You aren't fighting in this battle.</p>
  );

  const shown = !side ? null : side.kind === "neutral" ? (
    <NeutralGroupUnits
      group={groupShowing(side.group, creatureStatus.statusOf)}
      canAct={canAct}
      onCycle={(key) =>
        creatureStatus.cycle(
          key,
          side.group.creatures.find((creature) => creature.key === key)?.status ?? "standing"
        )
      }
      onWounds={(key, wounds) => void screen.changeCreature(key, { wounds })}
      onAdd={() => {
        setAddGroupKey(side.group.key);
        setPanel("add");
      }}
      onRemove={() => void screen.removeGroup(side.group.key)}
      roundMarks={screen.roundMarks.creatures}
    />
  ) : side.mine ? (
    mine
  ) : (
    <OtherWarband
      side={side}
      roster={rosters[side.participant.user.id]}
      isMobile={isMobile}
      onOpen={(unit, tab) => openGear(unit, tab, true)}
      roundMarks={screen.roundMarks.warband(side.participant.warband.id)}
    />
  );

  const scenario = battleState.battle.scenario || `Battle #${battleId}`;
  const numbered = battleNumberLabel(battleState.battle.number);
  const roundLine = (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span
        aria-hidden="true"
        className={cn(
          "h-[7px] w-[7px]",
          battleState.battle.status === "active" ? "bg-good" : "bg-muted-foreground"
        )}
      />
      {[
        isMobile ? numbered : "",
        `Round ${round}`,
        battleState.battle.status === "active" ? "live" : battleState.battle.status,
      ]
        .filter(Boolean)
        .join(" · ")}
    </div>
  );
  // the battle's one ember key (William, 6 Dec 2026: "Go with b, forge ember")
  const nextRoundButton = (
    <Button
      disabled={!canAct}
      onClick={() => void nextRound()}
      // on the web it sits in the tools' row, at their height
      className={cn("shrink-0 gap-1.5 px-3", isMobile && "min-h-11")}
    >
      Next round
      <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
    </Button>
  );
  const back = () => screen.leave();
  const feedBox = (
    <BattleFeed
      lines={feed}
      onUndo={(id) => void screen.undo(id).catch(() => undefined)}
      className={isMobile ? "max-h-[118px]" : "h-[min(60vh,560px)]"}
    />
  );
  const myWarband = sides.find((entry) => entry.id === mySide);
  const happenings = (
    <>
      <BattleHappenings happenings={screen.happenings} round={round} canAct={canAct} />
      <RoutTest
        battleId={battleId}
        side={myWarband?.kind === "warband" && myWarband.mine ? myWarband : undefined}
        heroes={sections?.heroes ?? []}
        round={round}
        canAct={canAct}
        onEndBattle={screen.canFinishMine ? () => screen.finishing.setIsOpen(true) : undefined}
      />
    </>
  );
  const strip = (
    <SideStrip
      sides={sides}
      selectedId={side?.id ?? ""}
      barRef={sideTabs.barRef}
      onSelect={(id) => {
        if (!isMobile) sideTabs.pick();
        setSelected(id);
      }}
    />
  );

  const sheets = (
    <>
      <KillSheet
        killer={killer}
        round={round}
        sides={otherSides}
        rosters={rosters}
        onOpenChange={(open) => (open ? null : setKiller(null))}
        onSave={screen.recordKill}
      />
      <GearSheet
        campaignId={campaignId}
        target={gear}
        canAct={canAct && !gear?.theirs}
        usedCount={screen.getUsedSingleUseItemCount}
        busyKey={items.activeItemActionKey}
        onOpenChange={(open) => (open ? null : setGear(null))}
        onUse={(unit, itemId) => {
          const item =
            unit.singleUseItems?.find((entry) => entry.id === itemId) ??
            unit.items
              ?.filter((entry) => entry.id === itemId)
              .map((entry) => ({ id: entry.id, name: entry.name, quantity: entry.count }))[0];
          if (item) void items.logItemUse(unit, item);
        }}
        onUndoUse={(unit, itemId) => void items.undoItemUse(unit, itemId).catch(() => undefined)}
      />
      <RoundSheet
        mode={roundMode}
        round={round}
        request={live}
        participants={participants}
        neutralGroups={neutralGroups}
        userId={userId}
        canForce={screen.canForceRound}
        onOpenChange={(open) => {
          if (open) return;
          if (roundMode === "incoming") setDismissed(requestId);
          setRoundSheet(null);
        }}
        onNotYet={() => {
          setDismissed(requestId);
          setRoundSheet(null);
        }}
        onAction={screen.changeTheRound}
      />
      <CombatSheet
        kind={combat}
        yours={combat === "ranged" ? pickable.shooters : pickable.yours}
        theirs={pickable.theirs}
        onOpenChange={(open) => (open ? null : setCombat(null))}
      />
      <UnitNoteSheet
        target={noteTarget}
        readOnly={!canAct}
        onOpenChange={(open) => (open ? null : setNoteTarget(null))}
        onSave={config.saveUnitNotes}
      />
      <BattleRulesSheet
        {...panelProps("rules")}
        campaignId={campaignId}
        scenario={{ name: scenario, id: battleState.battle.scenario_id }}
        warbands={participants.map((participant) => participant.warband)}
      />
      <BattleMenuSheet {...panelProps("menu")} kicker={scenario} sections={menu} />
      <FinishSheet finishing={screen.finishing} />
      <EditStatsSheet {...panelProps("edit")} units={editable} onSave={config.saveUnitOverride} />
      <AddUnitSheet
        {...panelProps("add")}
        campaignId={campaignId}
        draft={config.customUnitDraft}
        groups={neutralGroups}
        canAddToWarband={Boolean(me)}
        initialGroup={addGroupKey}
        onAddToWarband={config.addCustomUnit}
        onAddCreatures={screen.addCreatures}
        onNewGroup={() => setPanel("neutral")}
      />
      <AddNeutralGroupSheet
        {...panelProps("neutral")}
        onAdd={async (name) => {
          await screen.addGroup(name);
          const groups = battle.battleStateRef.current?.battle.neutral_groups ?? [];
          const added = groups[groups.length - 1];
          if (!added) return;
          // name only, then add (William, 25 Nov 2026): Add a unit opens with the new group picked
          setSelected(sideId.neutral(added.key));
          setAddGroupKey(added.key);
          setPanel("add");
        }}
      />
      <EndFightSheet
        {...panelProps("end")}
        campaignId={campaignId}
        battleId={battleId}
        participants={participants}
        applyBattleResponse={battle.applyBattleResponse}
      />
      {me ? (
        <BattleNotesSheet
          {...panelProps("notes")}
          notes={battleState.your_notes ?? ""}
          onSave={config.saveBattleNotes}
        />
      ) : null}
      <ConfirmDialog
        {...panelProps("cancel")}
        description="Cancel this battle for everyone? Nothing in it is kept."
        confirmText="Cancel battle"
        cancelText="Keep fighting"
        isConfirming={screen.creatorCancel.isCanceling}
        error={screen.creatorCancel.error}
        onConfirm={() => void screen.creatorCancel.cancel()}
      />
    </>
  );

  if (isMobile) {
    return (
      <div className="fixed inset-0 z-30 flex flex-col bg-page text-ink">
        <header className="flex shrink-0 items-center gap-1 border-b border-line bg-rail pb-2 pl-1 pr-2.5 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
          <IconButton look="plain" aria-label="Back to the campaign" onClick={back}>
            <ChevronLeft aria-hidden="true" />
          </IconButton>
          <div className="flex min-w-0 flex-1 flex-col gap-px">
            <h1 className="m-0 truncate font-display text-[17px] font-semibold text-head">
              {scenario}
            </h1>
            {roundLine}
          </div>
          {nextRoundButton}
        </header>
        <OfflineBar />
        <JumpScroller>
          {/* scrolls away with the column, and peeks back in for a strike (William, 11 Dec 2026;
              strikes/strip-peek.ts) */}
          <div
            data-strike-strip=""
            className="relative z-10 -mx-3 -mt-2.5 shrink-0 border-b border-line bg-bar px-3 py-2 data-[strip-peek]:sticky data-[strip-peek]:top-0"
          >
            {strip}
          </div>
          {happenings}
          {feedBox}
          {config.actionError ? (
            <p className="m-0 text-sm text-danger">{config.actionError}</p>
          ) : null}
          {shown}
        </JumpScroller>
        <div className="shrink-0 pb-[env(safe-area-inset-bottom,0px)]">
          <BattleTools isMobile onOpen={openTool} />
        </div>
        {sheets}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
            {campaign?.name ?? "Battle"} · {numbered || "battle"}
          </span>
          <h1 className="m-0 font-display text-[28px] font-semibold text-head">{scenario}</h1>
          {roundLine}
        </div>
        <BattleTools isMobile={false} onOpen={openTool}>
          {nextRoundButton}
        </BattleTools>
      </header>
      <StickyStrip>{strip}</StickyStrip>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(300px,360px)] items-start gap-6">
        <main className="flex min-w-0 flex-col gap-2.5">
          {config.actionError ? (
            <p className="m-0 text-sm text-danger">{config.actionError}</p>
          ) : null}
          {shown}
        </main>
        <aside className="sticky top-[88px] flex flex-col gap-3">
          {happenings}
          {feedBox}
        </aside>
      </div>
      {sheets}
    </div>
  );
}
