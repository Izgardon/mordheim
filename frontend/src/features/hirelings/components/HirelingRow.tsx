import type { ReactNode } from "react";

import { ReferenceRow, type ColumnSort } from "@/features/reference/ReferenceList";
import { cn } from "@/lib/utils";

import { feeParts, formatFee, upkeepWords, type Fee } from "../fees";
import { hirelingRace } from "../hireling-catalogue-kinds";
import type { HirelingProfile } from "../types/hireling-catalogue-types";

/** The web's columns, the fees and (the hired swords') rating sorting the list as a phone's menu. */
export const hirelingColumns = (sort: {
  hire: ColumnSort;
  upkeep: ColumnSort;
  rating?: ColumnSort;
}) => [
  { label: "Race", className: "w-[160px] shrink-0" },
  { label: "Hire fee", className: "w-[150px] shrink-0", sort: sort.hire, numeric: true },
  { label: "Upkeep", className: "w-[150px] shrink-0", sort: sort.upkeep, numeric: true },
  { label: "Rating", className: "w-[72px] shrink-0", sort: sort.rating, numeric: true },
];

/**
 * A fee in its web column: each part a line of its own ("90 gc", "+ 5 Campaign points"), so a fee
 * in resources never runs into the next column nor breaks mid-word.
 */
function FeeLines({ fee, className }: { fee: Fee; className?: string }) {
  return (
    <span className={cn("flex flex-col items-end", className)}>
      {feeParts(fee).map((part, index) => (
        <span key={index}>{index ? `+ ${part}` : part}</span>
      ))}
    </span>
  );
}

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
              <FeeLines key="fee" fee={entry.hire_fee} />,
              <FeeLines
                key="upkeep"
                fee={entry.upkeep_fee}
                className="text-[15px] font-medium text-text2"
              />,
              <span key="rating">{entry.rating !== null ? `+${entry.rating}` : "–"}</span>,
            ]
      }
    >
      {children}
    </ReferenceRow>
  );
}
