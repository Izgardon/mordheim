import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import { accoladesOn, membersAccolades } from "@/features/accolades/accolade-view";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

import { AccoladeShelf, AccoladeStack } from "./AccoladeMedals";
import { isGroup, liveMembers, type RosterUnit } from "./unit-view";

/**
 * A unit card's accolades (William, 3 Dec 2026), while the campaign has them on: closed, the
 * stack of small medals; open, each medal with its name. A henchmen group's closed card stacks its
 * members' together, and open leaves them to each member's line (`GroupMembers`).
 */
export default function UnitAccolades({
  entry,
  open,
  campaign,
}: {
  entry: RosterUnit;
  open: boolean;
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
    return <AccoladeStack accolades={together} name={name} seed={seed} campaignId={campaignId} />;
  }
  const props = {
    accolades: entry.unit.accolades,
    name,
    seed: `${entry.kind}:${entry.unit.id}`,
    campaignId,
  };
  return open ? <AccoladeShelf {...props} /> : <AccoladeStack {...props} />;
}
