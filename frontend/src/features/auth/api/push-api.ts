// api
import { apiRequest } from "@/lib/api-client";

/** A kind of phone notification and the player's switch for it; the server names and words them. */
export type PushKind = { kind: string; label: string; on: boolean };

/** What Account reads: off (no keys on the server), nothing is offered. */
export type PushSettings = { enabled: boolean; public_key: string | null; kinds: PushKind[] };

export function fetchPushSettings(signal?: AbortSignal) {
  return apiRequest<PushSettings>("/push/", { signal });
}

export function setPushKinds(kinds: Record<string, boolean>) {
  return apiRequest<PushSettings>("/push/", { method: "PATCH", body: { kinds } });
}

export function saveDevice(subscription: PushSubscriptionJSON) {
  return apiRequest<{ ok: true }>("/push/subscriptions/", { method: "POST", body: subscription });
}

export function removeDevice(endpoint: string) {
  return apiRequest<void>("/push/subscriptions/remove/", { method: "POST", body: { endpoint } });
}

export function sendTestPush() {
  return apiRequest<{ sent: number }>("/push/test/", { method: "POST" });
}
