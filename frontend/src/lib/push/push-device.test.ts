import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BLOCKED_MESSAGE,
  keyBytes,
  pushSupport,
  SUBSCRIBE_FAILED,
  subscribeDevice,
  unsubscribeDevice,
} from "./push-device";
import { installFakePush } from "./push-test-device";

const installState = vi.hoisted(() => vi.fn(() => "none"));
vi.mock("@/lib/install", () => ({ installState }));

let device: ReturnType<typeof installFakePush> | null = null;
afterEach(() => {
  device?.uninstall();
  device = null;
  installState.mockReturnValue("none");
});

describe("this device's push", () => {
  it("reads the server's base64url key as bytes", () => {
    expect(Array.from(keyBytes("BAEC_-8"))).toEqual([4, 1, 2, 255, 239]);
  });

  it("says what this device can do", () => {
    expect(pushSupport()).toBe("unsupported"); // jsdom: no service worker, no PushManager
    device = installFakePush();
    expect(pushSupport()).toBe("ready");
    installState.mockReturnValue("ios");
    expect(pushSupport()).toBe("ios-install"); // an iPhone in Safari: install first
    device.uninstall();
    device = installFakePush({ permission: "denied" });
    installState.mockReturnValue("installed");
    expect(pushSupport()).toBe("blocked");
  });

  it("asks permission, subscribes with the server's key, and keeps a subscription made with it", async () => {
    device = installFakePush({ permission: "granted" });

    const json = await subscribeDevice("BAEC");
    expect(device.requestPermission).toHaveBeenCalledTimes(1);
    expect(device.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: keyBytes("BAEC"),
    });
    expect(json.endpoint).toBe("https://fcm.googleapis.com/fcm/send/device-1");

    await subscribeDevice("BAEC");
    expect(device.pushManager.subscribe).toHaveBeenCalledTimes(1); // the same key: kept

    const old = device.held()!;
    await subscribeDevice("BAED"); // a new server key: the old subscription ends first
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(device.pushManager.subscribe).toHaveBeenCalledTimes(2);
  });

  it("subscribes nothing when the player says no", async () => {
    device = installFakePush({ permission: "denied" });

    await expect(subscribeDevice("BAEC")).rejects.toThrow(BLOCKED_MESSAGE);
    expect(device.pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("says so in its own words when the browser's push service fails", async () => {
    device = installFakePush({ permission: "granted" });
    device.pushManager.subscribe.mockRejectedValueOnce(
      new Error("Registration failed - push service error")
    );

    await expect(subscribeDevice("BAEC")).rejects.toThrow(SUBSCRIBE_FAILED);
  });

  it("unsubscribes and gives back the endpoint for the server", async () => {
    device = installFakePush({ permission: "granted" });
    expect(await unsubscribeDevice()).toBeNull();
    await subscribeDevice("BAEC");

    expect(await unsubscribeDevice()).toBe("https://fcm.googleapis.com/fcm/send/device-1");
    expect(device.held()).toBeNull();
  });
});
