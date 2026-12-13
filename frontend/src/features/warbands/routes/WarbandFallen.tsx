import { Link, useOutletContext, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";

import { TitleRule } from "@/components/ui/section-title";
import type { CampaignLayoutContext } from "@/features/campaigns/routes/CampaignLayout";
import { getErrorMessage } from "@/lib/get-error-message";

import { warbandFallenQuery } from "../api/warband-queries";
import FallenCard from "../components/fallen/FallenCard";

/**
 * The Hall of the Fallen (William, 2 Dec 2026; its own page from the warband's ⋯ menu, 13 Dec
 * 2026): the warband's dead heroes, hired swords and dramatis personae, newest death first, each
 * his card as it stood when he died, read only, for any member.
 */
export default function WarbandFallen() {
  const { id, warbandId } = useParams();
  const campaignId = Number(id);
  const { campaign } = useOutletContext<CampaignLayoutContext>();
  const list = useQuery(warbandFallenQuery(campaignId, Number(warbandId)));
  const name = list.data?.warband.name;
  return (
    <div className="flex flex-col gap-6 pb-14 max-[960px]:gap-4">
      <header className="flex flex-col gap-1.5">
        <Link
          to={`/campaigns/${campaignId}/warbands/${warbandId}`}
          className="inline-flex min-h-11 items-center gap-1 self-start text-[11px] font-semibold uppercase tracking-[0.28em] text-brass hover:text-head"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          {name ?? "Warband"}
        </Link>
        <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head max-[960px]:text-[28px]">
          Hall of the Fallen
        </h1>
        <TitleRule />
      </header>
      {list.isPending ? (
        <p className="m-0 text-sm text-muted-foreground">Reading the fallen…</p>
      ) : list.error ? (
        <p className="m-0 text-sm text-danger">{getErrorMessage(list.error)}</p>
      ) : list.data.fallen.length ? (
        <div className="grid items-start gap-x-3 gap-y-6 [grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))]">
          {list.data.fallen.map((fallen) => (
            <FallenCard
              key={fallen.key}
              fallen={fallen}
              campaign={campaign}
              warbandId={list.data.warband.id}
            />
          ))}
        </div>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">None have fallen.</p>
      )}
    </div>
  );
}
