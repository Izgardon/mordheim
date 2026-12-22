import { NumberInput } from "@/components/ui/number-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import CustomUnitFields from "@/features/battles/components/shared/CustomUnitFields";
import type { PrebattlePage } from "@/features/battles/hooks/usePrebattlePage";
import { usePrebattleRolls } from "@/features/battles/hooks/usePrebattleRolls";
import { numberedOr } from "@/features/battles/utils/battle-number";
import { cn } from "@/lib/utils";

import PrebattleEveryone from "./PrebattleEveryone";
import PrebattleGameStart from "./PrebattleGameStart";
import PrebattleUnits from "./PrebattleUnits";

type PrebattleBodyProps = {
  page: PrebattlePage;
  isMobile: boolean;
  onOpenNotes: () => void;
  /** The scenario and the rules, on the web; a phone's are in its battle bar. */
  onOpenRules: () => void;
};

/**
 * The pre-battle, built plainly on today's hooks: the units you bring with their
 * battle stat changes and temporary units, your rating, everyone's state, then Ready (and Start
 * and Cancel for the creator). Leaving the page takes your Ready back, as today.
 */
export default function PrebattleBody({
  page,
  isMobile,
  onOpenNotes,
  onOpenRules,
}: PrebattleBodyProps) {
  const { battle, selection, isOwnSelected, config, ratings, ready, visible, flags } = page;
  const { start, creatorCancel } = page;
  const { battleState, rosters, rosterErrors } = battle;
  const rolls = usePrebattleRolls();
  const me = selection.currentParticipant;
  const shown = selection.selectedParticipant;
  const shownRoster = shown ? rosters[shown.user.id] : undefined;
  const myRating = me ? (ratings.ratingInputsByUserId[me.user.id] ?? "") : "";
  const editable = flags.canEditOwnConfig ? config : undefined;
  const draft = config.customUnitDraft;
  const picked = config.ownUnitKeys.filter((key) => config.selectedUnitKeys.includes(key)).length;

  const actions = (
    <div className={cn("flex gap-2", isMobile ? "" : "flex-wrap")}>
      {flags.canCreatorCancelBattle ? (
        <Button
          variant="danger"
          className="min-h-12"
          disabled={creatorCancel.isCanceling}
          onClick={() => creatorCancel.setIsOpen(true)}
        >
          {isMobile ? "Cancel" : "Cancel battle"}
        </Button>
      ) : null}
      {me ? (
        <Button
          variant={flags.currentUserReady ? "secondary" : "primary"}
          className="min-h-12 flex-1 text-[15px]"
          disabled={flags.readyDisabled || ready.isUpdatingReady}
          onClick={() => void ready.toggleReady()}
        >
          {ready.isUpdatingReady ? "Saving…" : flags.currentUserReady ? "Not ready" : "Ready"}
        </Button>
      ) : null}
      {flags.showStart ? (
        <Button
          className="min-h-12 flex-1 text-[15px]"
          disabled={flags.startDisabled}
          onClick={() => start.setIsOpen(true)}
        >
          {start.isStarting ? "Starting…" : "Start battle"}
        </Button>
      ) : null}
    </div>
  );

  const units = !shown ? null : rosterErrors[shown.user.id] ? (
    <p className="m-0 text-sm text-danger">{rosterErrors[shown.user.id]}</p>
  ) : !shownRoster ? (
    <p className="m-0 text-sm text-muted-foreground">Reading the roster…</p>
  ) : (
    <PrebattleUnits
      roster={shownRoster}
      customUnits={visible.customUnits}
      selectedKeys={visible.selectedKeys}
      overrides={visible.overrides}
      config={isOwnSelected ? editable : undefined}
      rolls={isOwnSelected ? rolls : undefined}
    />
  );

  return (
    <div className={cn("flex flex-col gap-4 py-3", isMobile && "pb-28")}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
            {numberedOr(battleState.battle.number, "Before battle", "Before the battle")}
          </span>
          <h1 className="m-0 font-display text-[26px] font-semibold text-head">
            {battleState.battle.scenario || `Battle #${battleState.battle.id}`}
          </h1>
          {flags.readyLine ? <p className="m-0 text-sm text-text2">{flags.readyLine}</p> : null}
        </div>
        {isMobile ? null : (
          <div className="flex gap-2">
            <Button variant="secondary" aria-haspopup="dialog" onClick={onOpenRules}>
              Rules
            </Button>
            {me ? (
              <Button variant="secondary" onClick={onOpenNotes}>
                Battle notes
              </Button>
            ) : null}
          </div>
        )}
      </header>

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <PrebattleGameStart charts={page.gameStart} canAct={flags.canRollCharts} />
          <Card as="section" aria-labelledby="units-h" className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="units-h" className="m-0 font-display text-lg font-semibold text-head">
                {isOwnSelected ? "Your units" : `${shown?.warband.name ?? "Their"} units`}
              </h2>
              {isOwnSelected ? (
                <span className="text-xs text-muted-foreground">{picked} picked</span>
              ) : (
                <span className="text-xs text-muted-foreground">View only</span>
              )}
            </div>
            {units}
            {isOwnSelected && editable ? (
              <div className="flex flex-col gap-3 border-t border-line pt-3">
                {draft.isOpen ? (
                  <>
                    <CustomUnitFields draft={draft} />
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={draft.close}>
                        Cancel
                      </Button>
                      <Button
                        onClick={() => {
                          if (config.addCustomUnit()) ready.setActionError("");
                        }}
                      >
                        Add the unit
                      </Button>
                    </div>
                  </>
                ) : (
                  // an empty slot to add to, as the battle's own Add a unit is
                  <Button
                    variant="dashed"
                    size="fit"
                    className="min-h-12 w-full text-[13px]"
                    onClick={draft.toggleOpen}
                  >
                    Add a temporary unit
                  </Button>
                )}
              </div>
            ) : null}
          </Card>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <PrebattleEveryone page={page} picked={editable ? picked : undefined} />
          {me ? (
            <Card as="section" aria-labelledby="rating-h" className="flex flex-col gap-2 p-4">
              <h2 id="rating-h" className="m-0 font-display text-lg font-semibold text-head">
                Your rating
              </h2>
              <NumberInput
                aria-label="Your rating"
                // left empty, the server takes the warband's own rating at the start
                placeholder="Warband's"
                value={myRating}
                disabled={!flags.canEditOwnConfig}
                onChange={(event) => ratings.setRatingInput(me.user.id, event.target.value)}
                className="max-w-[160px] font-mono"
              />
            </Card>
          ) : null}
          {ready.actionError ? (
            <p className="m-0 text-sm text-danger">{ready.actionError}</p>
          ) : null}
          {isMobile ? null : actions}
        </aside>
      </div>

      {isMobile ? (
        // sits on the battle tools bar, 3.75rem tall (BottomBar), with no gap the list shows through
        <footer className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+3.75rem)] z-10 border-t border-line bg-rail px-3 py-2.5">
          {actions}
        </footer>
      ) : null}
    </div>
  );
}
