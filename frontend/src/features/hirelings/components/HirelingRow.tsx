import type { ReactNode } from "react";

import { ReferenceRow, type ColumnSort } from "@/features/reference/ReferenceList";
import { cn } from "@/lib/utils";

import { formatFee, upkeepWords } from "../fees";
import { hirelingRace } from "../hireling-catalogue-kinds";
import type { HirelingProfile } from "../types/hireling-catalogue-types";

/** The web's columns, the fees and (the hired swords') rating sorting the list as a phone's menu. */
export const hirelingColumns = (sort: {
  hire: ColumnSort;
  upkeep: ColumnSort;
  rating?: ColumnSort;
}) => [
  { label: "Race", className: "w-[160px] shrink-0" },
  { label: "Hire fee", className: "w-[120px] shrink-0", sort: sort.hire, numeric: true },
  { label: "Upkeep", className: "w-[120px] shrink-0", sort: sort.upkeep, numeric: true },
  { label: "Rating", className: "w-[72px] shrink-0", sort: sort.rating, numeric: true },
];

/** A fee in resources ("90 gc + 5 Campaign points") wraps in its column, never running into the next. */
const WRAPS = "!whitespace-normal";

/** One hired sword or dramatis persona: race, hire fee, upkeep and rating, greyed with a reason. */
export default function HirelingRow({
  entry,
  warning,
  isMobile,
  open,
  onToggle,
  children,
}: {
  entry: HirelingProfile;
  /** Why the warband can't usually hire him (empty when it can). */
  warning: string;
  isMobile: boolean;
  open: boolean;
  onToggle: () => void;
  /** The open row's detail. */
  children: ReactNode;
}) {
  const fee = formatFee(entry.hire_fee);
  const upkeep = formatFee(entry.upkeep_fee);
  return (
    <ReferenceRow
      id={String(entry.id)}
      open={open}
      onToggle={onToggle}
      name={entry.name}
      warn={warning}
      dim={Boolean(warning)}
      sub={
        isMobile
          ? [hirelingRace(entry), entry.rating !== null ? `Rating +${entry.rating}` : ""]
              .filter(Boolean)
              .join(" · ")
          : undefined
      }
      aside={
        <>
          <span className="font-mono text-[13px] font-bold text-ink">{fee}</span>
          <span className="text-xs text-muted-foreground">{upkeepWords(entry.upkeep_fee)}</span>
        </>
      }
      cells={
        isMobile
          ? undefined
          : [
              hirelingRace(entry) || "–",
              <span key="fee" className={WRAPS}>
                {fee}
              </span>,
              <span key="upkeep" className={cn(WRAPS, "text-[15px] font-medium text-text2")}>
                {upkeep}
              </span>,
              <span key="rating">{entry.rating !== null ? `+${entry.rating}` : "–"}</span>,
            ]
      }
    >
      {children}
    </ReferenceRow>
  );
}
