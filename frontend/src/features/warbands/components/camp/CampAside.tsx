import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight } from "lucide-react";

import { SectionTitle } from "@/components/ui/section-title";
import { PHASE_ACTION } from "@/features/battles/utils/open-battles";

import type { OpenCamp } from "./camp-types";
import CampRows from "./CampRows";
import SellDialog from "./SellDialog";
import VeteransDialog from "./VeteransDialog";

/**
 * Camp while the post-game is open (design E): on the web the sidebar beside the roster, all rows
 * at once; on a phone the post-game card (the battle and its result, the Aftermath's steps, each
 * ticked once its Next was pressed, with To the aftermath, then the camp block). There is no Ready:
 * the Aftermath's third step finishes it (William, 29 Nov 2026). Sell and Recruit open their
 * modals (sheets on a phone).
 */
export default function CampAside({ camp }: { camp: OpenCamp }) {
  const [modal, setModal] = useState<"sell" | "recruit" | null>(null);
  const done = camp.postgame.locks;
  const steps = [
    { label: "Injuries", done: done.injuries },
    { label: "XP", done: done.xp },
    { label: "Explore", done: done.explore },
  ];
  const rows = (
    <CampRows camp={camp} onSell={() => setModal("sell")} onRecruit={() => setModal("recruit")} />
  );
  const modals = (
    <>
      <SellDialog camp={camp} open={modal === "sell"} onClose={() => setModal(null)} />
      <VeteransDialog camp={camp} open={modal === "recruit"} onClose={() => setModal(null)} />
    </>
  );

  if (camp.isMobile) {
    return (
      <section
        aria-label="After the battle"
        className="flex flex-col gap-2.5 border border-accent-line bg-panel p-3"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text">
            {camp.title}
          </span>
          <span className="truncate text-xs text-muted-foreground">{camp.subtitle}</span>
        </div>
        <Link
          to={camp.aftermathPath}
          className="flex min-h-11 items-center gap-2 border border-border px-2.5 text-[13px] font-semibold text-text2"
        >
          <ol aria-label="Post battle" className="m-0 flex flex-1 list-none gap-2.5 p-0">
            {steps.map((step) => (
              <li key={step.label} className="flex items-center gap-1">
                {step.done ? (
                  <Check className="h-3.5 w-3.5 text-good" strokeWidth={2.5} aria-label="Done" />
                ) : null}
                {step.label}
              </li>
            ))}
          </ol>
          <span className="text-accent-hi">{PHASE_ACTION.postgame}</span>
          <ChevronRight className="h-4 w-4 text-accent-hi" aria-hidden="true" />
        </Link>
        <div className="flex flex-col border border-border bg-surface">
          <span className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-faint">
            Camp
          </span>
          {rows}
        </div>
        {modals}
      </section>
    );
  }

  return (
    <section
      aria-labelledby="camp-heading"
      className="flex flex-col gap-1 border border-accent-line bg-panel p-[18px]"
    >
      <div className="flex flex-col gap-0.5 pb-2.5">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent-text">
          After the battle
        </span>
        <SectionTitle id="camp-heading">Camp</SectionTitle>
      </div>
      {rows}
      {modals}
    </section>
  );
}
