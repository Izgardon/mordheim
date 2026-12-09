import { useState } from "react";

import GoldWindow from "../header/GoldWindow";
import FactsBand, { type FactTotal } from "./FactsBand";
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
  const totals: FactTotal[] = [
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

  return (
    <>
      <FactsBand totals={shownTotals} />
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
