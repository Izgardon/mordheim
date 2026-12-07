import { Link } from "react-router-dom";

import { useOpenCampaignBattles } from "@/features/battles/hooks/useOpenCampaignBattles";
import type { BattleState } from "@/features/battles/types/battle-types";
import { idleLabel } from "@/features/battles/utils/battle-timing";
import { PHASE_ACTION, yourOpenBattles } from "@/features/battles/utils/open-battles";
import { cn } from "@/lib/utils";

/**
 * Your unfinished battle that needs you most (the rejoin banner's pick), other than
 * `excludeBattleId`.
 */
export function findUnfinishedBattle(battles: BattleState[], excludeBattleId?: number) {
  return yourOpenBattles(battles, excludeBattleId)[0]?.state ?? null;
}

/**
 * Your unfinished battle, with a way back (BATL-NEW-01): "Still open: Street Fight, Battle 3, idle
 * 6 days. To the post battle". From the open battles list's `viewer`; the link opens the page where
 * you carry on, named as the rejoin banner names it. Shown on an invitation (its page and the
 * bell's card), where the rejoin banner is not.
 */
export default function UnfinishedBattleBanner({
  campaignId,
  excludeBattleId,
  onGo,
  className,
}: {
  campaignId: number;
  /** The battle the page is about already (an invitation's own battle). */
  excludeBattleId?: number;
  /** Called as the link is followed (e.g. to close a menu). */
  onGo?: () => void;
  className?: string;
}) {
  const { data } = useOpenCampaignBattles(campaignId);
  const open = yourOpenBattles(data ?? [], excludeBattleId)[0];
  if (!open) {
    return null;
  }
  const idle = idleLabel(open.state.battle.last_activity_at);
  return (
    <p
      role="status"
      className={cn(
        "border border-accent-line bg-accent-soft px-3 py-2 text-sm text-accent-hi",
        className
      )}
    >
      Still open: {open.title}
      {idle ? `, ${idle}` : ""}.{" "}
      <Link
        to={open.href}
        onClick={onGo}
        className="font-semibold text-ink underline underline-offset-2"
      >
        {PHASE_ACTION[open.phase]}
      </Link>
    </p>
  );
}
