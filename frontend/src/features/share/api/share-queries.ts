import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

import { getPublicList, getPublicWarband } from "./share-api";

const READ_AGAIN_AFTER_MS = 5 * 60_000;

/** A shared warband's public page (`GET public/warbands/<code>/`). */
export function usePublicWarband(code: string) {
  return useQuery({
    queryKey: queryKeys.shared("warband", code),
    queryFn: ({ signal }) => getPublicWarband(code, signal),
    enabled: Boolean(code),
    staleTime: READ_AGAIN_AFTER_MS,
  });
}

/** A shared list's public page (`GET public/lists/<code>/`). */
export function usePublicList(code: string) {
  return useQuery({
    queryKey: queryKeys.shared("list", code),
    queryFn: ({ signal }) => getPublicList(code, signal),
    enabled: Boolean(code),
    staleTime: READ_AGAIN_AFTER_MS,
  });
}

/** A code that shares nothing (any more): its page says so. */
export const notShared = (error: unknown) => error instanceof ApiError && error.status === 404;
