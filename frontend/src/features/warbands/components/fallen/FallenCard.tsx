import { useState } from "react";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { cn } from "@/lib/utils";

import type { FallenUnit } from "../../types/fallen-types";
import UnitCard from "../roster/UnitCard";
import UnitDetails from "../roster/UnitDetails";
import type { RosterUnit } from "../roster/unit-view";

const nothing = () => undefined;

/**
 * One of the fallen (William, 13 Dec 2026: "the unit cards at their death, completely
 * uneditable"): how he died and how many battles he fought, over his card as it stood, opening
 * as any card does and changing nothing.
 */
export default function FallenCard({
  fallen,
  campaign,
  warbandId,
}: {
  fallen: FallenUnit;
  campaign: CampaignSummary | null;
  warbandId: number;
}) {
  const [open, setOpen] = useState(false);
  // a pick he never made is no longer his to make
  const unit = { ...fallen.unit, pending_skills: 0, pending_spells: 0, pending_specials: 0 };
  const entry = { kind: fallen.kind, unit } as RosterUnit;
  const fought = `${fallen.battles_fought} ${fallen.battles_fought === 1 ? "battle" : "battles"} fought`;
  return (
    <article
      aria-label={fallen.unit.name}
      // open, it spans the row, as an open card on the roster does
      className={cn("flex min-w-0 flex-col gap-2", open && "col-span-full")}
    >
      <p className="m-0 flex flex-col gap-0.5">
        <span className="text-sm text-ink">{fallen.death}</span>
        <span className="text-xs text-muted-foreground">{fought}</span>
      </p>
      <UnitCard
        entry={entry}
        campaign={campaign}
        warbandId={warbandId}
        open={open}
        canEdit={false}
        onToggle={() => setOpen(!open)}
        onLoadout={nothing}
        onEdit={nothing}
        onRide={nothing}
      >
        {open ? (
          <UnitDetails
            entry={entry}
            campaign={campaign}
            canEdit={false}
            others={[]}
            onXp={nothing}
            onMoveItem={nothing}
            onSellItem={nothing}
            onBuyAgain={nothing}
            onRide={nothing}
            onLoadout={nothing}
            campaignId={campaign?.id ?? 0}
            warbandId={warbandId}
            onPick={nothing}
          />
        ) : null}
      </UnitCard>
    </article>
  );
}
