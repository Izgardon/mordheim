import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/lib/query-keys";

import { catalogueChanged } from "../catalogue-changed";
import {
  getArchivedCatalogue,
  restoreArchived,
  type ArchivedCatalogue,
  type ArchivedEntry,
  type ArchivedGroup,
} from "./archived-api";

/** Settings → Archived: read on each visit (anyone's delete may have added to it). */
export function useArchivedCatalogue(campaignId: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.campaign.archivedCatalogue(campaignId),
    queryFn: ({ signal }) => getArchivedCatalogue(campaignId, signal),
    enabled: enabled && campaignId > 0,
    staleTime: 0,
  });
}

/** The archive without one entry, a kind left empty dropped. */
const without = (archive: ArchivedCatalogue, kind: string, id: number): ArchivedCatalogue => ({
  kinds: archive.kinds
    .map((group) =>
      group.kind === kind
        ? { ...group, entries: group.entries.filter((entry) => entry.id !== id) }
        : group
    )
    .filter((group) => group.entries.length > 0),
});

/**
 * Restore one entry: it leaves the archive at once, then every list its kind's Restore changes is
 * marked stale as `catalogue.changed` would for another member (the server skips the writer).
 */
export function useRestoreArchived(campaignId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ group, entry }: { group: ArchivedGroup; entry: ArchivedEntry }) =>
      restoreArchived(group.kind, entry, campaignId),
    onSuccess: (_answer, { group, entry }) => {
      queryClient.setQueryData<ArchivedCatalogue>(
        queryKeys.campaign.archivedCatalogue(campaignId),
        (archive: ArchivedCatalogue | undefined) =>
          archive ? without(archive, group.kind, entry.id) : archive
      );
      group.lists.forEach((list) => catalogueChanged(queryClient, campaignId, list));
    },
  });
}
