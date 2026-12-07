import { FilterLine, FilterSelect } from "@/features/reference/FilterLine";
import { FilterRow, ReferenceSearch } from "@/features/reference/ReferenceFilters";

import { LOG_SORTS, categoryOptions } from "./log-filters";

import type { LogOrder } from "../../api/warbands-logs";

type LogFiltersProps = {
  isMobile: boolean;
  query: string;
  onQuery: (query: string) => void;
  /** The categories the whole log holds. */
  features: string[];
  feature: string;
  onFeature: (feature: string) => void;
  order: LogOrder;
  onOrder: (order: LogOrder) => void;
};

/**
 * The Log tab's search, Category and order (William, 7 Dec 2026: "spruce up the log ... in terms
 * of filtering, sorting etc so i could theoretically go and find something i needed"), laid out as
 * a reference page's: the search, then the dropdown on one line ended by the sort's arrows button,
 * on the web too, since the log has no headings to sort from.
 */
export function LogFilters(props: LogFiltersProps) {
  const { isMobile } = props;
  return (
    <div className="flex flex-col gap-2.5">
      <FilterRow isMobile={isMobile}>
        <ReferenceSearch
          value={props.query}
          onChange={props.onQuery}
          placeholder="Search the log"
          label="Search the log"
          isMobile={isMobile}
        />
      </FilterRow>
      <FilterLine
        isMobile={isMobile}
        webSort
        sort={{ options: LOG_SORTS, value: props.order, onChange: props.onOrder }}
      >
        <FilterSelect
          label="Category"
          allLabel="All categories"
          options={categoryOptions(props.features)}
          value={props.feature || "all"}
          onChange={(next) => props.onFeature(next === "all" ? "" : next)}
          isMobile={isMobile}
        />
      </FilterLine>
    </div>
  );
}
