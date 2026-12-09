import { apiRequest } from "../../../lib/api-client";
import { socketIdHeaders } from "@/lib/realtime/socket-headers";
import type { WarbandFallen } from "../types/fallen-types";
import type { WarbandSheet } from "../types/warband-sheet";
import type {
  Warband,
  WarbandCreatePayload,
  WarbandUpdatePayload,
  StillToDo,
  WarbandBattleNotes,
  WarbandBattles,
  WarbandRecordBattle,
  WarbandRulesChanged,
  WarbandUnitsSummary,
} from "../types/warband-types";

export async function getWarband(campaignId: number) {
  const data = await apiRequest<Warband[]>(
    `/warbands/?campaign_id=${encodeURIComponent(campaignId)}`
  );
  return data[0] ?? null;
}

export function getWarbandSummary(warbandId: number) {
  return apiRequest<WarbandUnitsSummary>(`/warbands/${warbandId}/summary/`);
}

/** Its last ten ended battles, newest first, each with its result and the other warbands. */
export function getWarbandRecord(warbandId: number) {
  return apiRequest<WarbandRecordBattle[]>(`/warbands/${warbandId}/record/`);
}

/** Every ended battle, newest first (the Battles tab). */
export function getWarbandBattles(warbandId: number) {
  return apiRequest<WarbandBattles>(`/warbands/${warbandId}/battles/`);
}

/** The Hall of the Fallen: its dead, newest death first, each with his deeds and how he died. */
export function getWarbandFallen(warbandId: number) {
  return apiRequest<WarbandFallen>(`/warbands/${warbandId}/fallen/`);
}

/** One of them with its unit notes and your own battle notes (whoever may edit the warband). */
export function getWarbandBattle(warbandId: number, battleId: number) {
  return apiRequest<WarbandBattleNotes>(`/warbands/${warbandId}/battles/${battleId}/`);
}

/** A post battle's Still to do (After the battle). */
export function getStillToDo(warbandId: number, battleId: number) {
  return apiRequest<StillToDo>(`/warbands/${warbandId}/battles/${battleId}/still-to-do/`);
}

/** Tick or untick one of its rows; the list as it stands after. */
export function tickStillToDo(warbandId: number, battleId: number, key: string, done: boolean) {
  return apiRequest<StillToDo>(`/warbands/${warbandId}/battles/${battleId}/still-to-do/`, {
    method: "POST",
    body: { key, done },
    headers: socketIdHeaders(),
  });
}

export function getWarbandSheet(warbandId: number) {
  return apiRequest<WarbandSheet>(`/warbands/${warbandId}/sheet/`);
}

/** The sheet's health check lines on their own (an editor's; none for anyone else). */
export function getWarbandHealth(warbandId: number) {
  return apiRequest<Pick<WarbandSheet, "health">>(`/warbands/${warbandId}/health/`);
}

export function createWarband(campaignId: number, payload: WarbandCreatePayload) {
  return apiRequest<Warband>("/warbands/", {
    method: "POST",
    body: {
      ...payload,
      campaign_id: campaignId,
    },
  });
}

/** The warband as saved, and what a new variant or type did to its rules. */
export type WarbandUpdateAnswer = Warband & { rules_changed?: WarbandRulesChanged | null };

export function updateWarband(warbandId: number, payload: Partial<WarbandUpdatePayload>) {
  return apiRequest<WarbandUpdateAnswer>(`/warbands/${warbandId}/`, {
    method: "PATCH",
    headers: socketIdHeaders(),
    body: payload,
  });
}

export function deleteWarband(warbandId: number) {
  return apiRequest<void>(`/warbands/${warbandId}/`, {
    method: "DELETE",
    headers: socketIdHeaders(),
  });
}
