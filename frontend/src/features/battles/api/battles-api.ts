import { apiRequest } from "@/lib/api-client";
import { realtimeSocketId } from "@/lib/realtime/client";

import type {
  AftermathStep,
  BattleCreatureStatus,
  BattleCustomUnit,
  BattleCreatePayload,
  BattleParticipantForView,
  BattlePostbattleState,
  ReportBattleResultPayload,
  BattleRosterMap,
  BattleState,
  BattleStateOf,
  BattleStateView,
  BattleUnitStats,
  FullViewParticipant,
  PendingReportedResult,
} from "@/features/battles/types/battle-types";
import type { UnitInformationPatch } from "@/features/battles/utils/unit-information-patch";

import { rethrowBattleWriteError } from "./battle-status-changed";

/**
 * Battle writes name this browser's socket (BUG-75), so the server leaves only this tab out of the
 * event the write broadcasts; your other tabs and devices still get it. Needs
 * `x-pusher-socket-id` in the backend's CORS_ALLOW_HEADERS.
 */
const battleWriteHeaders = () => {
  const socketId = realtimeSocketId();
  return socketId ? { "X-Pusher-Socket-Id": socketId } : undefined;
};

const battlePath = (campaignId: number, battleId: number, suffix: string) =>
  `/campaigns/${campaignId}/battles/${battleId}/${suffix}`;

/** What a battle write answers with: the battle, every participant in full, the events it added. */
type BattleWriteAnswer = BattleStateOf<FullViewParticipant>;

/**
 * A POST to one battle's `suffix` (`"start/"`), answered with the battle's state. A refusal
 * because the battle moved on (`battle_status_changed`) also has the pages read its state (BUG-19).
 */
function battleWrite(campaignId: number, battleId: number, suffix: string, body?: unknown) {
  return apiRequest<BattleWriteAnswer>(battlePath(campaignId, battleId, suffix), {
    method: "POST",
    headers: battleWriteHeaders(),
    ...(body === undefined ? {} : { body }),
  }).catch((error: unknown) => rethrowBattleWriteError(error, campaignId, battleId));
}

/** The caller's battles in this campaign that haven't ended or been canceled. */
export function listOpenCampaignBattles(
  campaignId: number,
  { signal }: { signal?: AbortSignal } = {}
) {
  return apiRequest<BattleState[]>(`/campaigns/${campaignId}/battles/?open=1`, { signal });
}

export function createBattle(campaignId: number, payload: BattleCreatePayload) {
  return apiRequest<BattleWriteAnswer>(`/campaigns/${campaignId}/battles/`, {
    method: "POST",
    headers: battleWriteHeaders(),
    body: payload,
  });
}

export function reportBattleResult(campaignId: number, payload: ReportBattleResultPayload) {
  return apiRequest<BattleWriteAnswer>(`/campaigns/${campaignId}/battles/report-result/`, {
    method: "POST",
    headers: battleWriteHeaders(),
    body: payload,
  });
}

/** The battle with its events after `sinceEventId`, participants in the `view` shape. */
export function getBattleState<View extends BattleStateView = "full">(
  campaignId: number,
  battleId: number,
  { sinceEventId = 0, view }: { sinceEventId?: number; view?: View } = {}
) {
  const params = new URLSearchParams({ sinceEventId: String(sinceEventId) });
  if (view) {
    params.set("view", view);
  }
  return apiRequest<BattleStateOf<BattleParticipantForView[View]>>(
    battlePath(campaignId, battleId, `state/?${params.toString()}`)
  );
}

export function getBattleRosters(campaignId: number, battleId: number) {
  return apiRequest<BattleRosterMap>(battlePath(campaignId, battleId, "rosters/"));
}

export function joinBattle(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "join/");
}

export function saveBattleParticipantConfig(
  campaignId: number,
  battleId: number,
  // Partial update: the server keeps its stored value for any key that is omitted.
  // `unit_information_patch` changes only the units and fields it names (BUG-44);
  // `unit_information_json` (prebattle's whole form) replaces every unit's editable fields.
  payload: {
    selected_unit_keys_json?: string[];
    unit_information_patch?: UnitInformationPatch;
    unit_information_json?: Record<string, unknown>;
    custom_units_json?: BattleCustomUnit[];
    declared_rating?: number | null;
    battle_notes?: string;
  }
) {
  return battleWrite(campaignId, battleId, "config/", payload);
}

/** An invitee declines before the battle starts (BUG-45); final, and fewer than two left cancels it. */
export function declineBattleInvite(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "decline/");
}

export function setBattleReady(campaignId: number, battleId: number, ready: boolean) {
  return battleWrite(campaignId, battleId, "ready/", { ready });
}

export function cancelBattleAsCreator(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "cancel-battle/");
}

export function startBattle(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "start/");
}

/** Records a single-use item's use (the only event the pages append directly). */
export function appendBattleEvent(
  campaignId: number,
  battleId: number,
  payload: { type: "item_used"; payload_json?: Record<string, unknown> }
) {
  return battleWrite(campaignId, battleId, "events/", payload);
}

export function setUnitOutOfAction(
  campaignId: number,
  battleId: number,
  payload: { unit_key: string; out_of_action: boolean }
) {
  return battleWrite(campaignId, battleId, "unit-ooa/", payload);
}

/** A rider off his mount for the rest of the battle, or back on it. */
export function setUnitDismounted(
  campaignId: number,
  battleId: number,
  payload: { unit_key: string; dismounted: boolean }
) {
  return battleWrite(campaignId, battleId, "unit-dismount/", payload);
}

export function recordUnitKill(
  campaignId: number,
  battleId: number,
  payload: {
    killer_unit_key: string;
    victim_unit_key?: string;
    /** A neutral creature: its stable key in the battle's neutral groups. */
    victim_neutral_key?: string;
    /** How it was done, as the kill sheet says. */
    how?: KillHow;
    victim_name?: string;
    notes?: string;
    earned_xp: boolean;
    /** A kill added in your own postbattle (BUG-11); without it postbattle refuses. */
    source?: "postbattle";
  }
) {
  return battleWrite(campaignId, battleId, "unit-kill/", payload);
}

export type RoundAction = "ask" | "agree" | "force" | "withdraw";

export type KillHow = "melee" | "shooting" | "magic" | "other";

/**
 * The next round: ask for it, agree to someone's ask, start it anyway, or take your
 * ask back. Once everyone still fighting agrees the round goes up and models stand up a step.
 */
export function changeRound(campaignId: number, battleId: number, action: RoundAction) {
  return battleWrite(campaignId, battleId, "round/", { action });
}

/**
 * A roll on one of the campaign's charts flagged for battle: the faces rolled here or at the
 * table. The server finds the result and posts it to every player's feed.
 */
export function rollBattleChart(
  campaignId: number,
  battleId: number,
  payload: { chart_id: number; faces: number[] }
) {
  return battleWrite(campaignId, battleId, "chart-rolls/", payload);
}

/** A neutral group: a name, filled through `changeNeutralGroup`'s `add`. */
export function addNeutralGroup(campaignId: number, battleId: number, payload: { name: string }) {
  return battleWrite(campaignId, battleId, "neutral-groups/", payload);
}

/** Creatures of one type, how many, their wounds and profile, for a neutral group. */
export type NeutralCreaturesInput = {
  creature_type: string;
  count: number;
  wounds: number;
  stats?: Partial<BattleUnitStats>;
};

/** Creatures added to a neutral group (`add`, numbered among their type), or the group taken away. */
export function changeNeutralGroup(
  campaignId: number,
  battleId: number,
  groupKey: string,
  change: { add: NeutralCreaturesInput } | { remove: true }
) {
  return battleWrite(campaignId, battleId, `neutral-groups/${groupKey}/`, change);
}

/** A neutral creature's status or wounds, for everyone in the battle. */
export function changeNeutralCreature(
  campaignId: number,
  battleId: number,
  creatureKey: string,
  change: { status?: BattleCreatureStatus; wounds?: number }
) {
  return battleWrite(campaignId, battleId, `neutral-creatures/${creatureKey}/`, change);
}

/** Undoes your own kill or item use until you finalise (BUG-11); the event stays, voided. */
export function voidBattleEvent(campaignId: number, battleId: number, eventId: number) {
  return battleWrite(campaignId, battleId, `events/${eventId}/void/`);
}

/**
 * A battle manager's End for a stuck fight (BATL-NEW-03): everyone still fighting goes to
 * postbattle and these results are confirmed. Players finish their own battle instead.
 */
export function finishBattle(
  campaignId: number,
  battleId: number,
  results: { winners: number[]; losers: number[] }
) {
  return battleWrite(campaignId, battleId, "finish/", results);
}

/**
 * Confirms (or changes) the results: the last player to finish or a battle manager, in
 * postbattle, until the battle ends. `winners: []` is No winner.
 */
export function confirmBattleResults(
  campaignId: number,
  battleId: number,
  results: { winners: number[]; losers: number[] }
) {
  return battleWrite(campaignId, battleId, "results/", results);
}

/** A warband's result in an ended battle: won, lost, or no winner when nobody won (decision 8). */
export type WarbandResult = "won" | "lost" | "no_winner";

/** `GET change-result/`: each warband still in an ended battle, its player and its result now. */
export type ResultChoices = {
  battle: { id: number; number: number | null; scenario: string };
  warbands: Array<{ id: number; name: string; player: string; result: WarbandResult }>;
};

/** What Change result offers for an ended battle (the campaign's owner and admins). */
export function getResultChoices(campaignId: number, battleId: number) {
  return apiRequest<ResultChoices>(battlePath(campaignId, battleId, "change-result/"));
}

/**
 * Changes an ended battle's result (William, 29 Nov 2026: "Yes in settings page changing a result
 * would be helpful"): the server corrects the wins and losses, logs the change and writes the
 * pivotal moments again.
 */
export function changeBattleResult(
  campaignId: number,
  battleId: number,
  results: { winners: number[]; losers: number[] }
) {
  return battleWrite(campaignId, battleId, "change-result/", results);
}

/** What a player says about his own fight when he finishes it (decision 4). */
export type DeclaredResult = "won" | "lost" | "undecided";

/**
 * Finishes your own fight (decision 4): your postbattle opens while the others play on. The last
 * player to finish ends the fight; his answer has `confirm_results`, the results modal's sides.
 */
export function finishMyBattle(campaignId: number, battleId: number, result: DeclaredResult) {
  return battleWrite(campaignId, battleId, "finish-mine/", { result });
}

export function approveReportedBattleResult(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "approve-result/");
}

export function declineReportedBattleResult(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "decline-result/");
}

/** Your reported results in the campaign still waiting for answers, newest first (BUG-46). */
export function listPendingReportedResults(
  campaignId: number,
  { signal }: { signal?: AbortSignal } = {}
) {
  return apiRequest<PendingReportedResult[]>(`/campaigns/${campaignId}/battles/pending-results/`, {
    signal,
  });
}

/** The submitter takes a reported result back; it is cancelled for everyone. */
export function withdrawReportedBattleResult(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "withdraw-result/");
}

export function saveBattlePostbattleDraft(
  campaignId: number,
  battleId: number,
  payload: { postbattle_json: BattlePostbattleState }
) {
  return battleWrite(campaignId, battleId, "postbattle/", payload);
}

/**
 * Next on an aftermath step: the step's results go to the warband there and then (William,
 * 18 Nov 2026). Idempotent: a step already applied only saves the draft again.
 */
export function applyAftermathStep(
  campaignId: number,
  battleId: number,
  step: AftermathStep,
  payload: { postbattle_json: BattlePostbattleState }
) {
  return battleWrite(campaignId, battleId, "postbattle-step/", { step, ...payload });
}

/** Ready: applies what is left of the aftermath, charges upkeep and finishes your part. */
export function finalizeBattlePostbattle(
  campaignId: number,
  battleId: number,
  payload?: { postbattle_json: BattlePostbattleState }
) {
  return battleWrite(campaignId, battleId, "finalize-postbattle/", payload);
}

/**
 * Ends a battle in postbattle now (BUG-09): whoever hasn't finished is skipped. The creator's, or
 * anyone with the campaign's manage_battles permission.
 */
export function closePostbattle(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "close-postbattle/");
}

/** Skip aftermath: nothing more from the page is applied, and you are ready for the next battle. */
export function confirmBattlePostbattle(campaignId: number, battleId: number) {
  return battleWrite(campaignId, battleId, "skip-postbattle/");
}
