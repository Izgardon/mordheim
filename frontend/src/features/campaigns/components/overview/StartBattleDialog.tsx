import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { numberedOr } from "@/features/battles/utils/battle-number";
import ScenarioField from "@/features/scenarios/components/ScenarioField";
import { cn } from "@/lib/utils";

import { useReadyUpBeforeStart } from "../../hooks/overview/useReadyUpBeforeStart";
import { useStartBattleForm, type BattleDialogMode } from "../../hooks/overview/useStartBattleForm";
import type { PairingGame, Pairings } from "../../api/pairings";
import type { CampaignPlayer } from "../../types/campaign-types";
import { READINESS_LABEL, readinessOf, type Readiness } from "./overview-data";
import PairingsSheet from "./PairingsSheet";
import { pickGame } from "./pairings-view";

const LABEL = "flex flex-col gap-1 text-xs font-bold text-muted-foreground";

/** A busy player's state beside him: "In battle 6" while he fights, else Post battle or "Before battle 6". */
function stateLabel(player: CampaignPlayer, state: Readiness) {
  if (player.battle_fighting)
    return numberedOr(player.battle_busy_battle_number, "In battle", "In battle");
  if (state === "ready") return null;
  if (state === "post") return READINESS_LABEL.post;
  return numberedOr(player.battle_busy_battle_number, "Before battle", "Before the battle");
}

/**
 * Start battle and Report a result (design E's header buttons): the scenario, who plays (anyone
 * in a pre-battle or a post-game can be invited, with his state shown; a player fighting a battle
 * can't be, one battle at a time), and for a result the date and the winners or No winner.
 * Starting a battle readies you up: your own open post-game is applied as saved first. Who plays
 * whom (William, 3 Dec 2026) suggests the players: a pick fills them, and anything can change.
 */
export default function StartBattleDialog({
  mode,
  onClose,
  campaignId,
  userId,
  players,
  onCreated,
}: {
  mode: BattleDialogMode | null;
  onClose: () => void;
  campaignId: number;
  userId: number;
  players: CampaignPlayer[];
  onCreated: () => void;
}) {
  const ready = useReadyUpBeforeStart(campaignId, userId);
  const form = useStartBattleForm({
    open: mode !== null,
    onOpenChange: (open) => (open ? null : onClose()),
    campaignId,
    creatorUserId: userId,
    players,
    initialMode: mode ?? "start_battle",
    beforeStart: ready.readyUp,
    onBattleCreated: onCreated,
  });
  const report = form.mode === "report_result";
  // someone to play against: two or more warbands raised, yours among them or not
  const opponents = form.eligiblePlayers.length > 1;
  const chosen = new Set([...form.selectedUserIds, userId]);
  const [pairingsOpen, setPairingsOpen] = useState(false);
  const pick = (pairings: Pairings, game: PairingGame) => {
    const { invite, refused } = pickGame(pairings, game);
    form.pickPlayers(invite);
    for (const line of refused) toast.warning(line);
    setPairingsOpen(false);
  };

  return (
    <ModalSheet
      open={mode !== null}
      onOpenChange={(open) => (open ? null : onClose())}
      kicker={report ? "Played already" : "New battle"}
      title={report ? "Report a result" : "Start a battle"}
      footer={
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2">
          <Button variant="secondary" className="min-h-12" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="min-h-12 text-[15px]"
            disabled={form.submitDisabled}
            onClick={() => void form.handleSubmit()}
          >
            {form.isSubmitting ? "Sending…" : report ? "Report result" : "Start battle"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <ScenarioField
          campaignId={campaignId}
          value={form.scenarioPick}
          onChange={form.setScenarioPick}
        />
        {report ? (
          <label className={LABEL}>
            Played on
            <Input
              type="date"
              value={form.battleDate}
              onChange={(event) => form.setBattleDate(event.target.value)}
            />
          </label>
        ) : null}
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="sr-only">Who plays</legend>
          <div className="flex min-h-9 items-center justify-between gap-2">
            <span aria-hidden="true" className="text-xs font-bold text-muted-foreground">
              Who plays
            </span>
            {report || !opponents ? null : (
              <Button size="sm" variant="secondary" onClick={() => setPairingsOpen(true)}>
                Who plays whom
              </Button>
            )}
          </div>
          {opponents ? null : (
            <p className="m-0 text-sm text-text2">
              {form.eligiblePlayers.length
                ? "Nobody else has raised a warband yet."
                : "No warbands raised yet."}
            </p>
          )}
          {form.eligiblePlayers.map((player) => {
            const state = readinessOf(player);
            const you = player.id === userId;
            const label = stateLabel(player, state);
            return (
              <label
                key={player.id}
                className={cn(
                  "flex min-h-11 items-center gap-3 border px-3",
                  chosen.has(player.id) ? "border-accent-line bg-accent-soft" : "border-border",
                  form.fighting(player) && "opacity-60"
                )}
              >
                <Checkbox
                  checked={chosen.has(player.id)}
                  disabled={you || form.fighting(player)}
                  onChange={() => form.toggleUser(player.id)}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-bold text-ink">
                    {you ? "You" : player.name} · {player.warband?.name}
                  </span>
                </span>
                {label ? (
                  <span
                    className={cn("text-xs", state === "post" ? "text-accent-text" : "text-danger")}
                  >
                    {label}
                  </span>
                ) : null}
              </label>
            );
          })}
        </fieldset>
        {report ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-muted-foreground">Winners</span>
            <div className="flex flex-wrap gap-1.5">
              {form.selectableWinners.map((warband) => (
                <Chip
                  key={warband.id}
                  pressed={form.selectedWinnerWarbandIds.includes(warband.id)}
                  onClick={() => form.toggleWinner(warband.id)}
                >
                  {warband.name}
                </Chip>
              ))}
              <Chip pressed={form.noWinner} onClick={() => form.chooseNoWinner(!form.noWinner)}>
                No winner
              </Chip>
            </div>
          </div>
        ) : ready.openPostgame ? (
          <p className="m-0 border border-accent-line bg-accent-soft px-3 py-2 text-[13px] text-accent-hi">
            Starting finishes your post battle for {ready.openPostgame.battle.scenario} as you saved
            it.
          </p>
        ) : null}
        {form.error ? <p className="m-0 text-sm text-danger">{form.error}</p> : null}
      </div>
      {report ? null : (
        <PairingsSheet
          campaignId={campaignId}
          open={pairingsOpen && mode !== null}
          onOpenChange={setPairingsOpen}
          onPick={pick}
        />
      )}
    </ModalSheet>
  );
}
