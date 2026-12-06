import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";

import { ATTENTION_BAND, ATTENTION_TEXT } from "@/components/ui/attention";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import PlaceRollPanel from "@/features/battles/components/aftermath/PlaceRollPanel";
import { useCampaignExplorationChart } from "@/features/exploration/api/exploration-queries";
import type { FoundPlace } from "@/features/exploration/utils/places-found";
import { cn } from "@/lib/utils";

import { useAfterBattleView } from "./after-battle-view";
import type { OpenCamp } from "./camp-types";
import CampRows from "./CampRows";
import ExplorationResult from "./ExplorationResult";
import SellDialog from "./SellDialog";
import StillToDo from "./StillToDo";
import VeteransDialog from "./VeteransDialog";

const label = "text-[10px] font-bold uppercase tracking-[0.12em] text-brass";

/**
 * After the battle, once the Aftermath's three steps are done (William, 29 Nov 2026: "we need to
 * make the section collapsible ... step 3 is visible as well as that has the exploration result
 * that they might need to refer back to"): the injuries still to do, the exploration result,
 * then camp's rows as a checklist. It stays until his next battle starts (the server's `viewer.after_battle`) or he
 * dismisses it; open, closed or dismissed is remembered per battle in this browser. It folds on a
 * phone only (William, 4 Dec 2026: "it shouldnt be minimisable on web"), its head the battle and
 * its result alone, with a way to the post battle beside them ("lets remove the 'after the
 * battle' line"). Its head wears the ember's attention trim (William, 6 Dec 2026: "isn't as
 * intense as it needs to be. Unsure if full orange is the answer though").
 */
export default function AfterBattle({ camp }: { camp: OpenCamp }) {
  const battleId = camp.battleState.battle.id;
  const { view, change } = useAfterBattleView(battleId);
  const { data: chart } = useCampaignExplorationChart(camp.campaignId);
  const [modal, setModal] = useState<"sell" | "recruit" | null>(null);
  const [reading, setReading] = useState<{ found: FoundPlace | null; open: boolean }>({
    found: null,
    open: false,
  });
  if (view === "dismissed") return null;
  const folds = camp.isMobile;
  const open = !folds || view === "open";
  const heading = (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="truncate text-[15px] font-semibold text-head">{camp.title}</span>
      <span className="truncate text-[13px] text-muted-foreground">{camp.subtitle}</span>
    </span>
  );

  return (
    <Card as="section" plate aria-label="After the battle" className="flex flex-col">
      {/* the ember edge and its warm tint run down the whole card, open or folded (William, 6 Dec
          2026: "Can the gradient on the dropdown section there carry on throughout the card when
          expanded") */}
      <div data-attention="after-battle" className={cn("flex flex-col", ATTENTION_BAND)}>
        <div className="flex items-center gap-1 py-1.5 pl-4 pr-1.5">
          {folds ? (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${camp.title}, ${open ? "fold away" : "open"}`}
              onClick={() => change(open ? "closed" : "open")}
              className="-ml-2 flex min-h-12 min-w-0 flex-1 items-center gap-2 pl-2 text-left"
            >
              <ChevronDown
                className={cn("h-4 w-4 shrink-0", ATTENTION_TEXT, !open && "-rotate-90")}
                aria-hidden="true"
              />
              {heading}
            </button>
          ) : (
            <div className="flex min-h-12 min-w-0 flex-1 items-center">{heading}</div>
          )}
          <IconButton
            asChild
            aria-label="Open the post battle"
            look="plain"
            className={cn(ATTENTION_TEXT, "hover:text-ember-hi")}
          >
            <Link to={camp.aftermathPath}>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </IconButton>
          <IconButton aria-label="Dismiss" look="plain" onClick={() => change("dismissed")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
        {open ? (
          <div className="flex flex-col gap-4 border-t border-line p-4">
            <StillToDo
              campaignId={camp.campaignId}
              warbandId={camp.warbandId}
              battleId={battleId}
            />
            {camp.postgame.locks.explore ? (
              <div className="flex flex-col gap-2">
                <span className={label}>Explore</span>
                <ExplorationResult
                  camp={camp}
                  chart={chart}
                  onReadAndRoll={(found) => setReading({ found, open: true })}
                />
              </div>
            ) : null}
            <div className="flex flex-col border border-border bg-surface">
              <span className={cn(label, "px-2.5 pb-1 pt-2")}>Camp</span>
              <CampRows
                camp={camp}
                onSell={() => setModal("sell")}
                onRecruit={() => setModal("recruit")}
              />
            </div>
          </div>
        ) : null}
      </div>
      <SellDialog camp={camp} open={modal === "sell"} onClose={() => setModal(null)} />
      <VeteransDialog camp={camp} open={modal === "recruit"} onClose={() => setModal(null)} />
      <PlaceRollPanel
        key={reading.found?.place.name}
        campaignId={camp.campaignId}
        found={reading.found}
        open={reading.open}
        onOpenChange={(next) => setReading((now) => ({ ...now, open: next }))}
      />
    </Card>
  );
}
