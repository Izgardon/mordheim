import { useState } from "react";

import { GameIcon, type GameIconName } from "@/components/ui/game-icons";
import { Odometer } from "@/components/ui/odometer";
import { FIT_VALUE, useFitRow } from "@/lib/use-fit-row";
import { cn } from "@/lib/utils";

import GoldWindow from "../header/GoldWindow";
import RatingWindow from "../header/RatingWindow";
import RecordWindow from "../header/RecordWindow";
import UnitsWindow from "../header/UnitsWindow";
import { getWarbandUnitCount, shownWarbandRating } from "../../utils/warband-utils";
import type {
  HenchmenGroup,
  Warband,
  WarbandHero,
  WarbandHireling,
} from "../../types/warband-types";

type WarbandStatsProps = {
  campaignId: number;
  warband: Warband;
  heroes: WarbandHero[];
  hirelings: WarbandHireling[];
  henchmenGroups: HenchmenGroup[];
  /** Shows the Treasury tab (the Gold window's link). */
  onTreasury: () => void;
  /** A workshop's warband: its running cost in place of its gold and record. */
  workshop?: { cost: number } | null;
};

type Window = "rating" | "gold" | "units" | "record";

type Total = {
  label: string;
  icon: GameIconName;
  value: string | number;
  /** The smaller part after the value: "gc", "of 15". */
  unit?: string;
  hint: string;
  /** Opens its window; a total with none (a workshop's cost) is plain text. */
  onClick?: () => void;
};

/**
 * A total's value, opening its window: on one line, at the size the row shares (`useFitRow`),
 * its unit smaller.
 */
function StatValue({ label, value, unit, hint, onClick }: Total) {
  const fit = { [FIT_VALUE]: "" };
  const look =
    "block w-full overflow-hidden whitespace-nowrap text-left font-display text-[26px] font-bold text-head";
  const shown = (
    <>
      <Odometer value={value} />{" "}
      {unit ? <span className="text-[0.5em] font-semibold text-faint">{unit}</span> : null}
    </>
  );
  if (!onClick) {
    return (
      <span {...fit} className={look}>
        {shown}
      </span>
    );
  }
  return (
    <button
      {...fit}
      type="button"
      onClick={onClick}
      className={cn(look, "underline-offset-4 hover:underline")}
      aria-label={`${label} ${value}${unit ? ` ${unit}` : ""}: ${hint}`}
    >
      {shown}
    </button>
  );
}

/**
 * The info line (design E): Rating, Gold, Units of the maximum and Record, each with its small
 * icon, and each opening a window on what makes it up (William, 22 Nov 2026).
 */
export default function WarbandStats(props: WarbandStatsProps) {
  const { warband, heroes, hirelings, henchmenGroups } = props;
  const [shown, setShown] = useState<Window | null>(null);
  const rating = shownWarbandRating(warband, heroes, hirelings, henchmenGroups);
  const units = warband.unit_count ?? getWarbandUnitCount(heroes, hirelings, henchmenGroups);
  const record = `${warband.wins ?? 0}–${warband.losses ?? 0}`;
  const rows = warband.rating_breakdown ?? [];
  const totals: Total[] = [
    {
      label: "Rating",
      icon: "rating",
      value: rating,
      hint: "see the breakdown",
      onClick: () => setShown("rating"),
    },
    {
      label: "Gold",
      icon: "gold",
      value: warband.gold ?? 0,
      unit: "gc",
      hint: "see the last trades",
      onClick: () => setShown("gold"),
    },
    {
      label: "Units",
      icon: "units",
      value: units,
      unit: warband.max_units ? `of ${warband.max_units}` : undefined,
      hint: "see every unit",
      onClick: () => setShown("units"),
    },
    {
      label: "Record",
      icon: "record",
      value: record,
      hint: "see the last battles",
      onClick: () => setShown("record"),
    },
  ];
  const { workshop } = props;
  // a workshop's warband (apps/workshop) shows its running cost (no budget: William, 27 Nov 2026),
  // never its gold or a record, and its rating plain, with no breakdown: it plays no battles
  const shownTotals = workshop
    ? [
        {
          label: "Cost",
          icon: "gold" as const,
          value: workshop.cost,
          unit: "gc",
          hint: "",
        },
        { ...totals[0], onClick: undefined },
        totals[2],
      ]
    : totals;
  const opener = (name: Window) => (open: boolean) => setShown(open ? name : null);
  const row = useFitRow<HTMLDListElement>(
    26,
    shownTotals.map((total) => `${total.value} ${total.unit ?? ""}`)
  );

  return (
    <>
      {/* the facts band: an iron plate, its cells parted by iron rules (Forge) */}
      <dl
        ref={row}
        data-metal="plate"
        className={cn(
          "relative m-0 grid border-2 border-iron bg-fill-plate px-5 shadow-plate max-[960px]:px-2.5",
          "[&>div+div]:border-l [&>div+div]:border-iron [&>div+div]:pl-[18px] max-[960px]:[&>div+div]:pl-2.5",
          workshop ? "grid-cols-3" : "grid-cols-4"
        )}
      >
        {shownTotals.map((total) => (
          <div
            key={total.label}
            className="flex min-w-0 flex-col gap-0.5 py-3.5 pr-3 max-[960px]:py-2.5 max-[960px]:pr-1.5"
          >
            <dt className="flex items-center gap-1.5 text-[11px] uppercase text-brass max-[960px]:text-[9.5px] max-[960px]:tracking-[0.1em]">
              <GameIcon name={total.icon} className="h-3.5 w-3.5 text-accent-text" />
              {total.label}
            </dt>
            <dd className="m-0 min-w-0">
              <StatValue {...total} />
            </dd>
          </div>
        ))}
      </dl>
      {workshop ? null : (
        <RatingWindow
          open={shown === "rating"}
          onOpenChange={opener("rating")}
          warbandName={warband.name}
          rating={rating}
          rows={rows}
        />
      )}
      <GoldWindow
        open={shown === "gold"}
        onOpenChange={opener("gold")}
        campaignId={props.campaignId}
        warbandId={warband.id}
        warbandName={warband.name}
        gold={warband.gold ?? 0}
        onTreasury={() => {
          setShown(null);
          props.onTreasury();
        }}
      />
      <UnitsWindow
        open={shown === "units"}
        onOpenChange={opener("units")}
        warbandName={warband.name}
        rows={rows}
      />
      <RecordWindow
        open={shown === "record"}
        onOpenChange={opener("record")}
        campaignId={props.campaignId}
        warbandId={warband.id}
        warbandName={warband.name}
        record={record}
      />
    </>
  );
}
