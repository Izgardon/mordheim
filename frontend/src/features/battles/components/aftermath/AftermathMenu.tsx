import { useState } from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MoreMenu } from "@/components/ui/more-menu";
import { confirmBattlePostbattle } from "@/features/battles/api/battles-api";
import { useRefreshOpenBattles } from "@/features/battles/hooks/useOpenCampaignBattles";
import type { PostgameBattle } from "@/features/battles/hooks/usePostgameBattle";
import type { BattleState } from "@/features/battles/types/battle-types";
import { getErrorMessage } from "@/lib/get-error-message";
import { useAppStore } from "@/stores/app-store";

/**
 * The Aftermath's ⋯ menu: Skip aftermath, which finishes your part of the battle (William,
 * 18 Nov 2026: "skip post battle should just become skip aftermath"). It asks first; the page then
 * leaves for the warband. Nobody ends another player's post-battle from here: closing one is a
 * battle manager's, in Settings → Battles. Once his post battle is finished there is nothing left to
 * skip, so the menu goes (William, 5 Dec 2026: "when post battle is completed can we get rid of the
 * menu button that has the skip post battle option").
 */
export default function AftermathMenu({
  battle,
  battleState,
}: {
  battle: PostgameBattle;
  battleState: BattleState;
}) {
  const campaignId = battleState.battle.campaign_id;
  const battleId = battleState.battle.id;
  const { clearCurrentBattleSession } = useAppStore();
  const refreshOpenBattles = useRefreshOpenBattles(campaignId);
  const [skipOpen, setSkipOpen] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [skipError, setSkipError] = useState("");
  const done = (next: BattleState) => {
    clearCurrentBattleSession();
    void refreshOpenBattles();
    battle.applyBattleResponse(next);
  };

  const skip = async () => {
    setSkipping(true);
    setSkipError("");
    try {
      const next = await confirmBattlePostbattle(campaignId, battleId);
      setSkipOpen(false);
      done(next);
    } catch (error) {
      setSkipError(getErrorMessage(error, "Couldn't skip the post battle."));
    } finally {
      setSkipping(false);
    }
  };
  const record = battle.participant?.postbattle_json?.aftermath;
  const finished =
    battle.participant?.status === "confirmed_postbattle" || Boolean(record?.done_at);
  if (finished) return null;
  // What a Next has already handed over stays in the warband; only the rest is given up.
  const applied = record?.applied ?? [];
  const kept = applied.length ? " The steps you have already confirmed stay in your warband." : "";

  return (
    <>
      <MoreMenu
        label="More post battle actions"
        entries={[{ label: "Skip post battle", onSelect: () => setSkipOpen(true) }]}
      />
      <ConfirmDialog
        open={skipOpen}
        onOpenChange={(open) => {
          setSkipOpen(open);
          setSkipError("");
        }}
        title="Skip post battle"
        description={`Skip the rest of your post battle? Nothing else from this page is applied: no experience, injuries, finds or shards.${kept} You are ready for the next battle.`}
        confirmText={skipping ? "Skipping…" : "Skip post battle"}
        isConfirming={skipping}
        error={skipError}
        onConfirm={() => void skip()}
      />
    </>
  );
}
