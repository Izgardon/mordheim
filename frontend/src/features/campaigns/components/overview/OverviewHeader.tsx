import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Flag } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { MoreMenu, type MoreMenuEntry } from "@/components/ui/more-menu";
import { TitleRule } from "@/components/ui/section-title";
import type { YourOpenBattle } from "@/features/battles/utils/open-battles";
import { cn } from "@/lib/utils";

import { isArchived } from "../../capabilities";
import { useNeedsWarband } from "../layout/NoWarbandBanner";
import type { CampaignSummary } from "../../types/campaign-types";
import BattleButton from "./BattleButton";

type OverviewHeaderProps = {
  campaign: CampaignSummary;
  isMobile: boolean;
  /** Your battle that needs you most: the Start battle button goes there instead. */
  battle: YourOpenBattle | null;
  /** The server's `capabilities.start_battle`: you have no battle open. */
  canStartBattle: boolean;
  onStartBattle: () => void;
  onReportResult: () => void;
};

/** The invite: the campaign's join code, to copy and send. */
function InviteDialog({
  campaign,
  open,
  onClose,
}: {
  campaign: CampaignSummary;
  open: boolean;
  onClose: () => void;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(campaign.join_code);
      toast.success("Join code copied.");
    } catch {
      toast.error("Couldn't copy it; select the code instead.");
    }
  };
  return (
    <ModalSheet
      open={open}
      onOpenChange={(next) => (next ? null : onClose())}
      kicker={campaign.name}
      title="Invite a player"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="min-h-12" onClick={onClose}>
            Done
          </Button>
          <Button className="min-h-12" onClick={() => void copy()}>
            Copy the code
          </Button>
        </div>
      }
    >
      <p className="m-0 select-all border border-accent-line bg-page px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.2em] text-head">
        {campaign.join_code}
      </p>
      <p className="m-0 text-xs text-muted-foreground">
        {campaign.player_count} of {campaign.max_players} places taken.
      </p>
    </ModalSheet>
  );
}

/**
 * The overview's header (design E): the campaign's name, Start battle and Report a result (the
 * same size), and the ⋯ menu: Invite a player and Campaign settings (Start the campaign is the
 * page's own banner, `StartCampaignBanner`). While you have a battle, Start battle takes you there
 * (Rejoin and the like); you start no other while one is open (William, 2 Dec 2026), so the menu
 * gains Start another battle only for a post battle whose battle has ended. An archived campaign
 * takes no new battles.
 */
export default function OverviewHeader(props: OverviewHeaderProps) {
  const { campaign, isMobile } = props;
  const navigate = useNavigate();
  // with no warband yet, raising one is the screen's main action (the banner's), so Start battle is iron
  const needsWarband = useNeedsWarband(campaign, useLocation().pathname);
  const [inviteOpen, setInviteOpen] = useState(false);
  const archived = isArchived(campaign);
  const menu: MoreMenuEntry[] = [
    ...(archived ? [] : [{ label: "Invite a player", onSelect: () => setInviteOpen(true) }]),
    // the server's word: none while a battle of his is open (its post battle after it ended isn't)
    ...(props.battle && props.canStartBattle
      ? [{ label: "Start another battle", onSelect: props.onStartBattle }]
      : []),
    { label: "Campaign settings", onSelect: () => navigate(`/campaigns/${campaign.id}/settings`) },
  ];
  const buttons = archived ? null : (
    <>
      <BattleButton
        battle={props.battle}
        onStartBattle={props.onStartBattle}
        quiet={needsWarband}
        icon={!isMobile}
        // on a phone a battle's way back ("Answer the invitation") takes a row of its own, never wrapped
        className={isMobile ? cn("min-h-12 px-3", props.battle && "col-span-3") : "min-w-[168px]"}
      />
      <Button
        size="lg"
        variant="secondary"
        className={isMobile ? cn("min-h-12", props.battle && "col-span-2") : "min-w-[168px]"}
        onClick={props.onReportResult}
      >
        {isMobile ? null : <Flag aria-hidden="true" />}
        Report a result
      </Button>
    </>
  );

  return (
    <>
      {isMobile ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px] gap-2">
          {buttons}
          <MoreMenu label="More campaign actions" entries={menu} className="h-12 w-11" />
        </div>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
              Campaign · {campaign.player_count}{" "}
              {campaign.player_count === 1 ? "player" : "players"}
            </span>
            <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head">
              {campaign.name}
            </h1>
            <TitleRule />
          </div>
          <div className={cn("flex flex-wrap gap-2")}>
            {buttons}
            <MoreMenu label="More campaign actions" entries={menu} />
          </div>
        </header>
      )}
      <InviteDialog campaign={campaign} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </>
  );
}
