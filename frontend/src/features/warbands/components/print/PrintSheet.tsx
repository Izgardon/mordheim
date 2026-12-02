import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { formatDate } from "@/lib/dates";

import { useItemLabel } from "../../hooks/units/useItemLabel";
import type { useWarbandSheet } from "../../hooks/warband/useWarbandSheet";
import type { RosterUnit } from "../roster/unit-view";
import PrintUnit from "./PrintUnit";

type Sheet = ReturnType<typeof useWarbandSheet>;

/** The facts heading the sheet: gold (a workshop's warband: its cost), rating, warriors, record. */
function facts(sheet: Sheet): [string, string][] {
  const warband = sheet.warband!;
  const money: [string, string] = sheet.workshop
    ? ["Cost", `${sheet.workshop.cost} gc`]
    : ["Gold", `${warband.gold ?? 0} gc`];
  const rows: [string, string][] = [money, ["Rating", String(warband.rating ?? 0)]];
  const most = warband.max_units ? ` of ${warband.max_units}` : "";
  rows.push(["Warriors", `${warband.unit_count ?? 0}${most}`]);
  if (!sheet.workshop) {
    rows.push(["Record", `${warband.wins ?? 0}–${warband.losses ?? 0}`]);
    for (const resource of warband.resources ?? [])
      rows.push([resource.name, String(resource.amount)]);
  }
  return rows;
}

function Section({
  title,
  units,
  render,
}: {
  title: string;
  units: RosterUnit[];
  render: (entry: RosterUnit) => React.ReactNode;
}) {
  if (!units.length) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h2 className="m-0 break-after-avoid border-b-2 border-black pb-0.5 font-display text-[13pt] font-bold uppercase tracking-[0.08em]">
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-2.5">{units.map(render)}</div>
    </section>
  );
}

/**
 * The warband sheet for paper (William, 2 Dec 2026, feature idea 3): black on white and nothing
 * told by colour alone, the warband's facts first, then its heroes, henchmen and hired swords,
 * each unit a ruled box never split across pages, and its rules at the end.
 */
export default function PrintSheet({
  campaignId,
  campaign,
  sheet,
}: {
  campaignId: number;
  campaign: CampaignSummary | null;
  sheet: Sheet;
}) {
  const warband = sheet.warband!;
  const itemLabel = useItemLabel(campaignId, warband.id);
  const unit = (entry: RosterUnit) => (
    <PrintUnit
      key={`${entry.kind}-${entry.unit.id}`}
      entry={entry}
      campaign={campaign}
      itemName={(item) => itemLabel(entry.unit, item)}
    />
  );
  const kicker = [sheet.workshop ? "Workshop" : campaign?.name, warband.warband_type?.name]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="flex flex-col gap-4 bg-white text-black">
      <header className="flex flex-col gap-2 border-b-2 border-black pb-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="m-0 text-[9pt] font-semibold uppercase tracking-[0.1em]">{kicker}</p>
          <p className="m-0 text-[9pt]">Printed {formatDate(new Date().toISOString())}</p>
        </div>
        <h1 className="m-0 font-display text-[24pt] font-bold leading-none">{warband.name}</h1>
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1 text-[10pt]">
          {facts(sheet).map(([label, value]) => (
            <div key={label} className="flex gap-1.5">
              <dt className="font-semibold uppercase tracking-[0.06em]">{label}</dt>
              <dd className="m-0 font-mono font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <Section
        title="Heroes"
        units={sheet.heroes.map((u) => ({ kind: "hero" as const, unit: u }))}
        render={unit}
      />
      <Section
        title="Henchmen"
        units={sheet.henchmenGroups.map((u) => ({ kind: "henchmen_group" as const, unit: u }))}
        render={unit}
      />
      <Section
        title="Hired swords"
        units={sheet.hirelings.map((u) => ({ kind: "hireling" as const, unit: u }))}
        render={unit}
      />
      {sheet.rules.length ? (
        <section aria-label="Warband rules" className="flex flex-col gap-2">
          <h2 className="m-0 break-after-avoid border-b-2 border-black pb-0.5 font-display text-[13pt] font-bold uppercase tracking-[0.08em]">
            Warband rules
          </h2>
          {sheet.rules.map((rule) => (
            <article key={rule.id} aria-label={rule.title} className="flex flex-col gap-0.5">
              <h3 className="m-0 break-after-avoid text-[10.5pt] font-bold">{rule.title}</h3>
              {rule.description ? (
                <p className="m-0 whitespace-pre-line text-[9.5pt] leading-snug">
                  {rule.description}
                </p>
              ) : null}
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}
