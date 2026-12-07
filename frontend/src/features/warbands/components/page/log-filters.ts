import type { FilterOption } from "@/features/reference/FilterLine";
import type { SortOption } from "@/features/reference/SortMenu";

import type { LogOrder } from "../../api/warbands-logs";
import { logFeatureLabel } from "../../utils/warband-utils";

/** The log's two orders (William, 7 Dec 2026: "filtering, sorting etc"). */
export const LOG_SORTS: ReadonlyArray<SortOption<LogOrder>> = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
];

/** The Category dropdown: every category the whole log holds, in the server's order. */
export const categoryOptions = (features: string[]): FilterOption<string>[] => [
  { id: "all", label: "All" },
  ...features.map((feature) => ({ id: feature, label: logFeatureLabel(feature) })),
];

/** "1 entry", "12 entries"; none, "No entries match." while filtered. */
export const entriesLine = (count: number, filtered: boolean) =>
  count === 0
    ? filtered
      ? "No entries match."
      : "No entries yet."
    : `${count} ${count === 1 ? "entry" : "entries"}`;
