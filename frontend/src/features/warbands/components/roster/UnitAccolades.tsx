import type { ComponentProps } from "react";

import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import { accoladesOn, membersAccolades } from "@/features/accolades/accolade-view";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { cn } from "@/lib/utils";

import { AccoladeLine, AccoladeStack } from "./AccoladeMedals";
import { isGroup, liveMembers, xpInfo, type RosterUnit } from "./unit-view";

/**
 * A unit card's accolades (William, 3 Dec 2026), while the campaign has them on: closed, the small
 * medals hang from the card's top edge beside its buttons (William, 4 Dec 2026: "so they kind of
 * drape down from the top"); open, every medal in a line, each opening its own. A henchmen group's closed card hangs
 * its members' together, and open leaves them to each member's line (`GroupMembers`). Under
 * Advance ready, which sits across the top edge, they hang just below it instead.
 */
export default function UnitAccolades({
  entry,
  open = false,
  campaign,
}: {
  entry: RosterUnit;
  open?: boolean;
  campaign: CampaignSummary | null;
}) {
  const registry = useAccoladeRegistry();
  if (!accoladesOn(campaign)) return null;
  const campaignId = campaign?.id ?? 0;
  const { name } = entry.unit;
  const under = Boolean(xpInfo(entry, campaign)?.advanceReady);
  if (isGroup(entry)) {
    if (open) return null;
    const together = membersAccolades(liveMembers(entry.unit), registry);
    const seed = `group:${entry.unit.id}`;
    return (
      <Drape accolades={together} name={name} seed={seed} campaignId={campaignId} under={under} />
    );
  }
  const props = {
    accolades: entry.unit.accolades,
    name,
    seed: `${entry.kind}:${entry.unit.id}`,
    campaignId,
  };
  return open ? <AccoladeLine {...props} /> : <Drape {...props} under={under} />;
}

/** The stack hung from the card's top edge: its ribbons start on the border (the card's 1px and 14px padding). */
function Drape({ under, ...props }: ComponentProps<typeof AccoladeStack> & { under: boolean }) {
  return (
    <div data-medal-drape className={cn("shrink-0", !under && "-mt-4")}>
      <AccoladeStack {...props} align="end" hang />
    </div>
  );
}
