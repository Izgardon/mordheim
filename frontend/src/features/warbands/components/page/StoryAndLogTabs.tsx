import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { capitalDice } from "@/lib/dice";
import { formatDate } from "@/lib/dates";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useMediaQuery } from "@/lib/use-media-query";

import { warbandLogsQuery } from "../../api/economy-queries";
import { LOG_FORMATTERS } from "../../data/log-formatters";
import { formatLogMessage } from "../../data/log-translations";
import { useBackstory } from "../../hooks/warband/useBackstory";
import { entriesLine } from "./log-filters";
import { LogFilters } from "./LogFilters";

import type { LogOrder } from "../../api/warbands-logs";
import type { Warband, WarbandLog } from "../../types/warband-types";

/** The warband's story: read, or edited in place by those who may. */
export function BackstoryTab({
  warband,
  canEdit,
  onWarbandUpdated,
}: {
  warband: Warband;
  canEdit: boolean;
  onWarbandUpdated: (warband: Warband) => void;
}) {
  const story = useBackstory({ warband, canEdit, onWarbandUpdated });
  if (story.isEditingBackstory) {
    return (
      <div className="flex flex-col gap-2">
        <textarea
          aria-label="Backstory"
          value={story.backstoryDraft}
          onChange={(event) => story.setBackstoryDraft(event.target.value)}
          className="min-h-[240px] border border-strong bg-page p-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />
        {story.backstoryError ? (
          <p className="text-sm text-danger">{story.backstoryError}</p>
        ) : null}
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={story.isSavingBackstory}
            onClick={() => void story.handleSaveBackstory()}
          >
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={story.cancelEditing}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-text2">
        {warband.backstory?.trim() || "No story written yet."}
      </p>
      {canEdit ? (
        <Button size="sm" variant="secondary" className="self-start" onClick={story.startEditing}>
          Edit the story
        </Button>
      ) : null}
    </div>
  );
}

/** A log line, its dice in capitals however it was stored ("2d6" reads "2D6"). */
const describe = (log: WarbandLog) => {
  const line =
    LOG_FORMATTERS[`${log.feature}:${log.entry_type}`]?.(log) ??
    formatLogMessage(log.feature, log.entry_type, log.payload ?? {});
  return typeof line === "string" ? capitalDice(line) : line;
};

/** One line of the log with its date; an undone one struck through, every part of it. */
function LogLine({ entry }: { entry: WarbandLog }) {
  return (
    <li className="flex flex-col gap-0.5 border-b border-line py-2.5">
      {entry.undone_at ? (
        <span className="text-sm text-muted-foreground">
          <s className="line-through [&_*]:line-through">{describe(entry)}</s> (undone)
        </span>
      ) : (
        <span className="text-sm text-ink">{describe(entry)}</span>
      )}
      <span className="text-xs text-muted-foreground">{formatDate(entry.created_at)}</span>
    </li>
  );
}

/**
 * The warband log, a page at a time, searched, filtered by category and ordered on the server
 * (William, 7 Dec 2026: "so i could theoretically go and find something i needed"), with the
 * count of the entries the filters keep.
 */
export function LogTab({ campaignId, warbandId }: { campaignId: number; warbandId: number }) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const [feature, setFeature] = useState("");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<LogOrder>("newest");
  const q = useDebouncedValue(query.trim());
  const logs = useInfiniteQuery(warbandLogsQuery(campaignId, warbandId, { feature, q, order }));
  const first = logs.data?.pages[0];
  const features = first?.features ?? [];
  const entries = logs.data?.pages.flatMap((page) => page.results) ?? [];
  const filtered = Boolean(feature || q);

  return (
    <div className="flex flex-col gap-4">
      {features.length || filtered ? (
        <LogFilters
          isMobile={isMobile}
          query={query}
          onQuery={setQuery}
          features={features}
          feature={feature}
          onFeature={setFeature}
          order={order}
          onOrder={setOrder}
        />
      ) : null}
      {logs.isPending ? (
        <p className="m-0 text-sm text-muted-foreground">Reading the log…</p>
      ) : first?.count !== undefined ? (
        <p className="m-0 text-sm text-muted-foreground" aria-live="polite">
          {entriesLine(first.count, filtered)}
        </p>
      ) : null}
      {entries.length ? (
        <ul className="m-0 flex list-none flex-col border-t border-line p-0">
          {entries.map((entry) => (
            <LogLine key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : null}
      {logs.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          disabled={logs.isFetchingNextPage}
          onClick={() => void logs.fetchNextPage()}
        >
          {order === "oldest" ? "Newer entries" : "Older entries"}
        </Button>
      ) : null}
    </div>
  );
}
