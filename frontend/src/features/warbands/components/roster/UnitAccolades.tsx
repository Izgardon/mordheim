import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import { accoladesOn, membersAccolades } from "@/features/accolades/accolade-view";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

import { AccoladeCount, AccoladeLine } from "./AccoladeMedals";
import { isGroup, liveMembers, type RosterUnit } from "./unit-view";

/**
 * A unit card's accolades (William, 3 Dec 2026), while the campaign has them on: closed, one medal
 * counting them in the bottom right under his XP, leaving the top line to his name (William, 11 Dec 2026: "i ideally
 * want the top line to allow as much width for the name as possible", then "just show a medal box
 * on minimised card that can be clicked to see them all as now"); open, every medal in a line, each
 * opening its own. A henchmen group's closed card counts its members' together, and open leaves
 * them to each member's line (`GroupMembers`).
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
  if (isGroup(entry)) {
    if (open) return null;
    const together = membersAccolades(liveMembers(entry.unit), registry);
    const seed = `group:${entry.unit.id}`;
    return <AccoladeCount accolades={together} name={name} seed={seed} campaignId={campaignId} />;
  }
  const props = {
    accolades: entry.unit.accolades,
    name,
    seed: `${entry.kind}:${entry.unit.id}`,
    campaignId,
  };
  return open ? <AccoladeLine {...props} /> : <AccoladeCount {...props} />;
}
