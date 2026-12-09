import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { NESTED_NAME, NESTED_SUB, NestedItem, NestedList } from "@/components/ui/nested-list";
import type { ArchivedEntry, ArchivedGroup } from "@/features/catalogue/archived/archived-api";
import {
  useArchivedCatalogue,
  useRestoreArchived,
} from "@/features/catalogue/archived/archived-queries";
import { formatDate } from "@/lib/dates";
import { getRefusalMessage } from "@/lib/get-error-message";

import { campaignCapabilities } from "../../capabilities";
import type { CampaignSummary } from "../../types/campaign-types";
import SettingsDisclosure from "./SettingsDisclosure";
import { SettingsCard } from "./settings-ui";
import { SettingsRowsLoading } from "./SettingsSkeleton";

const count = (entries: number) => `${entries} ${entries === 1 ? "entry" : "entries"}`;

/** The line under an entry's name: its type, Book for a book entry removed here, and since when. */
const subLine = (entry: ArchivedEntry) =>
  [entry.line, entry.book ? "Book" : "", entry.archived_at ? formatDate(entry.archived_at) : ""]
    .filter(Boolean)
    .join(" · ");

function ArchivedRow({
  group,
  entry,
  restore,
}: {
  group: ArchivedGroup;
  entry: ArchivedEntry;
  restore: ReturnType<typeof useRestoreArchived> | null;
}) {
  const busy = restore?.isPending && restore.variables?.entry.id === entry.id;
  const run = () =>
    restore?.mutate(
      { group, entry },
      {
        onSuccess: () => toast.success(`${entry.name} is back.`),
        onError: (failure) =>
          toast.error(`Couldn't restore ${entry.name}.`, {
            description: getRefusalMessage(failure, "Please try again."),
          }),
      }
    );
  const sub = subLine(entry);
  return (
    <NestedItem className="flex min-h-11 items-center gap-3 py-1.5 before:top-[22px]">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={NESTED_NAME}>{entry.name}</span>
        {sub ? <span className={NESTED_SUB}>{sub}</span> : null}
      </span>
      {restore ? (
        <Button
          size="sm"
          variant="secondary"
          aria-label={`Restore ${entry.name}`}
          disabled={busy}
          onClick={run}
        >
          {busy ? "Restoring…" : "Restore"}
        </Button>
      ) : null}
    </NestedItem>
  );
}

/**
 * Settings → Archived (William, 9 Dec 2026: "a campaigns setting section called archived that
 * shows (if one exists) a dropdown for each type (items, skills etc) with the archived things
 * underneath to be restored from"): a row per kind holding archived or removed entries, in the
 * server's order and words, folding open to them, each with Restore for whoever edits the
 * catalogue.
 */
export default function ArchivedSection({ campaign }: { campaign: CampaignSummary }) {
  const capabilities = campaignCapabilities(campaign);
  const archive = useArchivedCatalogue(campaign.id, capabilities.archived_catalogue);
  const restore = useRestoreArchived(campaign.id);
  const kinds = archive.data?.kinds ?? [];
  return (
    <SettingsCard title="Archived">
      {archive.isLoading ? (
        <SettingsRowsLoading label="Loading the archive" rows={2} />
      ) : kinds.length === 0 ? (
        <p className="m-0 text-sm text-text2">Nothing archived.</p>
      ) : (
        <div className="flex flex-col">
          {kinds.map((group) => (
            <SettingsDisclosure
              key={group.kind}
              title={group.label}
              summary={count(group.entries.length)}
            >
              <NestedList label={`Archived ${group.label.toLowerCase()}`}>
                {group.entries.map((entry) => (
                  <ArchivedRow
                    key={entry.id}
                    group={group}
                    entry={entry}
                    restore={capabilities.edit_catalogue ? restore : null}
                  />
                ))}
              </NestedList>
            </SettingsDisclosure>
          ))}
        </div>
      )}
    </SettingsCard>
  );
}
