import { apiRequest } from "../../../lib/api-client";
import { socketIdHeaders } from "@/lib/realtime/socket-headers";
import { pagePath, type CursorPage } from "./cursor-pages";

import type { WarbandLog, WarbandLogCreatePayload } from "../types/warband-types";

/**
 * A page of the log; the first also lists every category the whole log has, for the filter, and
 * counts the lines the filters keep.
 */
export type WarbandLogPage = CursorPage<WarbandLog> & { features?: string[]; count?: number };

export type LogOrder = "newest" | "oldest";

/** The Log tab's filters: a category, words every line must hold, and the order. */
export type LogFilters = { feature?: string; q?: string; order?: LogOrder };

/** One page of the log, filtered, searched and ordered on the server (ECON-PERF-06). */
export function listWarbandLogPage(
  warbandId: number,
  page: { limit: number; cursor?: string | null } & LogFilters
) {
  const path = pagePath(`/warbands/${warbandId}/logs/`, page, {
    feature: page.feature,
    q: page.q,
    order: page.order === "oldest" ? "oldest" : undefined,
  });
  return apiRequest<WarbandLogPage>(path);
}

export function createWarbandLog(warbandId: number, payload: WarbandLogCreatePayload) {
  return apiRequest<WarbandLog>(`/warbands/${warbandId}/logs/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: payload,
  });
}
