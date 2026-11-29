import { apiRequest } from "../../../lib/api-client";
import { socketIdHeaders } from "@/lib/realtime/socket-headers";

import type { ServerWarning } from "../types/companion-types";
import type { WarbandResource, WarbandTrade, WarbandUnitsSummary } from "../types/warband-types";

/** `POST resources/<id>/sell/`: the resource, its "Sell" ledger row and the new summary. */
export type WarbandResourceSale = {
  resource: WarbandResource;
  trade: WarbandTrade;
  summary: WarbandUnitsSummary;
  /** "You've already sold Wyrdstone since your last battle." (the sale went ahead). */
  warnings?: ServerWarning[];
};

export function createWarbandResource(warbandId: number, payload: { name: string }) {
  return apiRequest<WarbandResource>(`/warbands/${warbandId}/resources/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: payload,
  });
}

/**
 * `{ delta }` adds to the stored amount in the database (never below 0); `{ amount }` sets it;
 * `{ name }` renames it.
 */
export function updateWarbandResource(
  warbandId: number,
  resourceId: number,
  payload: { delta: number } | { amount: number } | { name: string }
) {
  return apiRequest<WarbandResource>(`/warbands/${warbandId}/resources/${resourceId}/`, {
    method: "PATCH",
    headers: socketIdHeaders(),
    body: payload,
  });
}

/** Sells `quantity` and records the sale in one request (BUG-68). */
export function sellWarbandResource(
  warbandId: number,
  resourceId: number,
  payload: { quantity: number; price: number }
) {
  return apiRequest<WarbandResourceSale>(`/warbands/${warbandId}/resources/${resourceId}/sell/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: payload,
  });
}

export function deleteWarbandResource(warbandId: number, resourceId: number) {
  return apiRequest<void>(`/warbands/${warbandId}/resources/${resourceId}/`, {
    method: "DELETE",
    headers: socketIdHeaders(),
  });
}
