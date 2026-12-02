import { installState } from "@/lib/install";

/**
 * This browser's side of phone notifications (Web Push; the server is apps/push): whether it can
 * get them, and its subscription with its push service. The service worker (public/push-sw.js)
 * shows what arrives. Permission is only ever asked for on the player's tap.
 */

/**
 * What this device can do: subscribe; first be added to the Home Screen (an iPhone in Safari, where
 * push works only for the installed app, iOS 16.4 and later); nothing (no push here); or the
 * player has blocked notifications for the site.
 */
export type PushSupport = "ready" | "ios-install" | "unsupported" | "blocked";

export const BLOCKED_MESSAGE =
  "Notifications are blocked for this site. Allow them in the browser's settings.";
export const NO_WORKER_MESSAGE = "The app isn't ready for notifications yet. Reload and try again.";
export const SUBSCRIBE_FAILED = "This browser couldn't turn on notifications. Please try again.";
/** How long Turn on waits for the service worker (registered lazily after the page loads). */
export const WORKER_WAIT_MS = 10_000;

export class PushRefused extends Error {}

export function pushSupport(): PushSupport {
  if (installState() === "ios") return "ios-install";
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }
  return Notification.permission === "denied" ? "blocked" : "ready";
}

/** The server's public key (base64url) as the bytes PushManager takes. */
export function keyBytes(base64url: string): Uint8Array {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function sameKey(held: ArrayBuffer | null | undefined, key: Uint8Array) {
  if (!held) return false;
  const bytes = new Uint8Array(held);
  return bytes.length === key.length && bytes.every((byte, index) => byte === key[index]);
}

async function workerRegistration(wait = WORKER_WAIT_MS) {
  const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), wait));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

/** This device's subscription, or null (none, or no push here). */
export async function deviceSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/**
 * Turn on: asks for permission (this is the tap), then subscribes with the server's key, replacing
 * a subscription made with another key. Answers what the server keeps.
 */
export async function subscribeDevice(publicKey: string): Promise<PushSubscriptionJSON> {
  if ((await Notification.requestPermission()) !== "granted") {
    throw new PushRefused(BLOCKED_MESSAGE);
  }
  const registration = await workerRegistration();
  if (!registration) throw new PushRefused(NO_WORKER_MESSAGE);
  const key = keyBytes(publicKey);
  const held = await registration.pushManager.getSubscription();
  if (held && sameKey(held.options.applicationServerKey, key)) return held.toJSON();
  await held?.unsubscribe();
  try {
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    });
    return subscription.toJSON();
  } catch {
    throw new PushRefused(SUBSCRIBE_FAILED); // the browser's own words ("push service error") help nobody
  }
}

/** Turn off: this device's subscription ends; answers its endpoint for the server, or null. */
export async function unsubscribeDevice(): Promise<string | null> {
  const subscription = await deviceSubscription();
  if (!subscription) return null;
  await subscription.unsubscribe();
  return subscription.endpoint;
}

/**
 * Signing out or another account: this device stops getting the last player's pushes. Its push
 * service then answers the server 410 for it, and the server deletes the row.
 */
export function forgetPushDevice() {
  void unsubscribeDevice().catch(() => undefined);
}
