import { ENTRY_BODY, ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { cn } from "@/lib/utils";

import type { CampaignChart } from "../types/rule-types";
import ChartTable from "./ChartTable";

/** One chart whole: when it is rolled, its results, and what is true of the chart rather than a
 * single result. Read only — a chart is looked up, never applied. */
export default function CampaignChartView({
  chart,
  heading,
}: {
  chart: CampaignChart;
  /** Its title, shown when the modal's own title is an umbrella's name rather than this chart's. */
  heading?: boolean;
}) {
  return (
    <section className="flex flex-col gap-2">
      {heading ? <h3 className={cn("m-0 text-[15px]", ENTRY_TITLE)}>{chart.title}</h3> : null}
      {chart.description ? (
        <p className={cn("m-0 whitespace-pre-line text-[13px]", ENTRY_BODY)}>{chart.description}</p>
      ) : null}
      {chart.rows.length ? <ChartTable rows={chart.rows} dice={chart.dice} /> : null}
      {chart.note ? (
        <p className={cn("m-0 whitespace-pre-line text-xs", ENTRY_SUB)}>{chart.note}</p>
      ) : null}
    </section>
  );
}
