import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import type { Accolade } from "../types";

/** The registry changes only with a deploy: read once a session, more or less, and kept offline. */
const REGISTRY_STALE_TIME_MS = 60 * 60_000;

export function listAccolades() {
  return apiRequest<Accolade[]>("/accolades/");
}

/** Every accolade by its code, in the registry's order (`order`: its place), or an empty map while it loads. */
export function useAccoladeRegistry() {
  const query = useQuery({
    queryKey: queryKeys.accolades(),
    queryFn: listAccolades,
    staleTime: REGISTRY_STALE_TIME_MS,
  });
  return useMemo(() => {
    const rows = query.data ?? [];
    return new Map(rows.map((accolade, order) => [accolade.code, { ...accolade, order }]));
  }, [query.data]);
}

export type AccoladeRegistry = ReturnType<typeof useAccoladeRegistry>;
