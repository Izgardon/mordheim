import { apiRequest } from "@/lib/api-client";

import type { PublicList, PublicWarband } from "../types";

/**
 * A shared warband's or list's public page, by its code. Sent with no token, so it reads the same
 * for anyone and a stale session never touches it.
 */
export function getPublicWarband(code: string, signal?: AbortSignal) {
  return apiRequest<PublicWarband>(`/public/warbands/${encodeURIComponent(code)}/`, {
    signal,
    token: null,
  });
}

export function getPublicList(code: string, signal?: AbortSignal) {
  return apiRequest<PublicList>(`/public/lists/${encodeURIComponent(code)}/`, {
    signal,
    token: null,
  });
}
