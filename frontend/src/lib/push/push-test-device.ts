import { vi } from "vitest";

/**
 * A browser with push for tests: a service worker registration whose PushManager subscribes, and
 * Notification's permission. `uninstall()` takes them away again.
 */
export function installFakePush({ permission = "default" as NotificationPermission } = {}) {
  let held: PushSubscription | null = null;
  const makeSubscription = (key: BufferSource) => {
    const endpoint = "https://fcm.googleapis.com/fcm/send/device-1";
    const subscription = {
      endpoint,
      options: { applicationServerKey: new Uint8Array(key as ArrayBuffer).buffer },
      toJSON: () => ({ endpoint, keys: { p256dh: "p256", auth: "auth" } }),
      unsubscribe: vi.fn(async () => {
        held = null;
        return true;
      }),
    } as unknown as PushSubscription;
    return subscription;
  };
  const pushManager = {
    getSubscription: vi.fn(async () => held),
    subscribe: vi.fn(async ({ applicationServerKey }: PushSubscriptionOptionsInit) => {
      held = makeSubscription(applicationServerKey as BufferSource);
      return held;
    }),
  };
  const registration = { pushManager } as unknown as ServiceWorkerRegistration;
  const requestPermission = vi.fn(async () => permission);
  vi.stubGlobal("PushManager", function PushManager() {});
  vi.stubGlobal(
    "Notification",
    Object.assign(function Notification() {}, { permission, requestPermission })
  );
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { ready: Promise.resolve(registration), getRegistration: async () => registration },
  });
  return {
    pushManager,
    requestPermission,
    held: () => held,
    uninstall() {
      vi.unstubAllGlobals();
      delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker;
    },
  };
}
