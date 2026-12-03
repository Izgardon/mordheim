/** The worker's push handlers (public/push-sw.js), run against a fake worker scope. */
import { describe, expect, it, vi } from "vitest";

import script from "../../../public/push-sw.js?raw";

type Listener = (event: Record<string, unknown>) => void;

function worker(windows: { url: string; navigate: ReturnType<typeof vi.fn> }[] = []) {
  const listeners: Record<string, Listener> = {};
  const showNotification = vi.fn(async () => undefined);
  const openWindow = vi.fn(async () => null);
  const scope = {
    location: { origin: "https://app.test" },
    registration: { showNotification },
    clients: {
      matchAll: vi.fn(async () => windows.map((open) => ({ ...open, focus: async () => open }))),
      openWindow,
    },
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
  };
  new Function("self", script)(scope);
  const fire = async (type: string, event: Record<string, unknown>) => {
    let done: Promise<unknown> = Promise.resolve();
    listeners[type]({ ...event, waitUntil: (promise: Promise<unknown>) => (done = promise) });
    await done;
  };
  return { fire, showNotification, openWindow };
}

describe("the worker's push handlers", () => {
  // William, 3 Dec 2026: "i cant see the icon in the notificaiton bar, just a white square":
  // Android draws the badge from its alpha alone, so it is the shard's silhouette, not the icon
  it("shows the server's words with the app's icon and its silhouette badge, its page kept for the tap", async () => {
    const sw = worker();
    const data = {
      title: "Trade offer",
      body: "Bruno wants to trade.",
      url: "/campaigns/4",
      tag: "t-1",
    };

    await sw.fire("push", { data: { json: () => data } });

    expect(sw.showNotification).toHaveBeenCalledWith("Trade offer", {
      body: "Bruno wants to trade.",
      tag: "t-1",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      data: { url: "/campaigns/4" },
    });
  });

  it("still shows something for a push it can't read", async () => {
    const sw = worker();
    await sw.fire("push", { data: { json: () => JSON.parse("not json") } });

    expect(sw.showNotification).toHaveBeenCalledWith(
      "Mordheim Chronicler",
      expect.objectContaining({ body: "", data: { url: "/" } })
    );
  });

  it("takes an open window of the app to the page, or opens the app there", async () => {
    const navigate = vi.fn(async () => undefined);
    const open = worker([{ url: "https://app.test/campaigns", navigate }]);
    const close = vi.fn();

    await open.fire("notificationclick", {
      notification: { close, data: { url: "/campaigns/4" } },
    });
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("https://app.test/campaigns/4");
    expect(open.openWindow).not.toHaveBeenCalled();

    const none = worker();
    await none.fire("notificationclick", {
      notification: { close, data: { url: "https://elsewhere.test/phish" } },
    });
    expect(none.openWindow).toHaveBeenCalledWith("https://app.test/"); // never another site
  });
});
