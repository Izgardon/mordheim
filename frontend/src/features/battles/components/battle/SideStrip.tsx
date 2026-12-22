import type { Ref } from "react";

import { Gem } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

import { sideLine, type BattleSide } from "./battle-units";

type SideStripProps = {
  sides: BattleSide[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
  /** The strip as a tab bar (`useTabScroll`): on the web a pick keeps it at the top of the screen. */
  barRef?: Ref<HTMLDivElement>;
};

/** How full the bar is and its colour: near the rout test it turns to danger; neutrals stay muted. */
function bar(side: BattleSide) {
  if (side.kind === "neutral") {
    return { pct: side.total ? (side.out / side.total) * 100 : 0, tone: "bg-muted-foreground" };
  }
  const pct = Math.min(100, Math.round((side.out / side.routAt) * 100));
  return { pct, tone: side.out >= side.routAt - 1 && side.out > 0 ? "bg-danger" : "bg-primary" };
}

/**
 * The strip under the top bar (design E): a chip for each warband in the battle and each neutral
 * group, with how many are out and a bar towards the rout test. Tapping one shows its units.
 */
export default function SideStrip({
  sides,
  selectedId,
  onSelect,
  className,
  barRef,
}: SideStripProps) {
  return (
    <div
      ref={barRef}
      role="tablist"
      aria-label="Warbands in this battle"
      className={cn(
        "scrollbar-hidden flex gap-1.5 overflow-x-auto overscroll-x-contain",
        className
      )}
    >
      {sides.map((side) => {
        const on = side.id === selectedId;
        const { pct, tone } = bar(side);
        return (
          <button
            key={side.id}
            type="button"
            role="tab"
            aria-selected={on}
            data-strike-side={side.id}
            onClick={() => onSelect(side.id)}
            // a small iron plate bound at its corners; the side you look at brass-edged, your own
            // with its ember
            data-metal="plate"
            className={cn(
              "relative m-1 flex min-h-[52px] w-[150px] shrink-0 min-[961px]:w-auto min-[961px]:min-w-[150px] min-[961px]:max-w-[280px] flex-col gap-[3px] border bg-fill-iron px-2.5 py-1.5 text-left shadow-[var(--shadow-bevel),0_2px_0_#000,0_4px_10px_rgba(0,0,0,0.35)] [--plate-size:14px]",
              on ? "border-brass bg-fill-tab-on" : "border-iron-hi"
            )}
          >
            <span
              className={cn(
                "flex items-center gap-1.5 truncate font-display text-xs font-bold",
                on ? "text-head" : "text-text2"
              )}
            >
              {side.kind === "warband" && side.mine ? <Gem /> : null}
              <span className="truncate">{side.name}</span>
            </span>
            <span className="text-[11px] text-muted-foreground">{sideLine(side)}</span>
            <span aria-hidden="true" className="h-[3px] bg-line">
              <span className={cn("block h-[3px]", tone)} style={{ width: `${pct}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
