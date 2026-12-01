import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";

import AftermathBody from "@/features/battles/components/aftermath/AftermathBody";
import AftermathSkeleton from "@/features/battles/components/aftermath/AftermathSkeleton";
import { usePostgameBattle } from "@/features/battles/hooks/usePostgameBattle";
import { campaignCapabilities } from "@/features/campaigns/capabilities";
import type { CampaignLayoutContext } from "@/features/campaigns/routes/CampaignLayout";
import { useMediaQuery } from "@/lib/use-media-query";

/**
 * The Aftermath (design E), today's post-battle route rebuilt: your injuries, experience and
 * exploration after a battle, saved to the postbattle draft as you go and applied step by step as
 * you press Next (William, 18 Nov 2026); the third finishes it, with upkeep (William, 29 Nov 2026).
 * Before your post-game opens it says where to go instead; once it is done, its steps are read.
 */
export default function Aftermath() {
  const { id, battleId } = useParams();
  const campaignId = Number(id);
  const { campaign } = useOutletContext<CampaignLayoutContext>();
  const isMobile = useMediaQuery("(max-width: 960px)");
  const battle = usePostgameBattle(
    campaignId,
    Number(battleId),
    campaignCapabilities(campaign).manage_battles
  );
  const { battleState, participant } = battle;
  const warbandPath = `/campaigns/${campaignId}/warband`;

  if (battle.isLoading) return <AftermathSkeleton />;
  if (battle.error || !battleState) {
    return <p className="text-sm text-danger">{battle.error || "No record of that battle."}</p>;
  }
  if (!participant) return <p className="text-sm text-text2">You weren't in this battle.</p>;
  // the battle may have ended with its winner: his aftermath is his own and goes on, and once its
  // three steps are done any of them opens to be read (William, 29 Nov 2026); a skipped one has none
  const done = participant.status === "confirmed_postbattle";
  if (done && participant.skipped_postbattle) {
    return <Navigate to={warbandPath} replace />;
  }
  const stillOpen = ["inviting", "prebattle", "active"].includes(battleState.battle.status);
  if (!done && participant.status !== "finished_battle" && stillOpen) {
    // Not finished fighting yet: the battle's own route sends him to his page.
    return <Navigate to={`/campaigns/${campaignId}/battles/${battleState.battle.id}`} replace />;
  }
  if (!done && participant.status !== "finished_battle") {
    return (
      <p className="text-sm text-text2">
        Your post battle opens once you finish your fight.{" "}
        <Link to={`/campaigns/${campaignId}`} className="font-semibold text-accent-text">
          Back to the campaign
        </Link>
      </p>
    );
  }
  if (battle.rosterError) return <p className="text-sm text-danger">{battle.rosterError}</p>;
  if (!battle.roster) return <AftermathSkeleton />;

  return (
    <AftermathBody
      campaign={campaign}
      battle={battle}
      battleState={battleState}
      me={participant}
      isMobile={isMobile}
    />
  );
}
