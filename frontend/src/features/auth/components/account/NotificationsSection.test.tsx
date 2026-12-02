import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BLOCKED_MESSAGE, keyBytes } from "@/lib/push/push-device";
import { installFakePush } from "@/lib/push/push-test-device";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { IOS_INSTALL_FIRST, NotificationsSection, UNSUPPORTED } from "./NotificationsSection";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
const installState = vi.hoisted(() => vi.fn(() => "none"));
vi.mock("@/lib/install", () => ({ installState }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));

const KEY = "BAEC";
const SETTINGS = {
  enabled: true,
  public_key: KEY,
  kinds: [
    { kind: "battle_invite", label: "Battle invitations", on: true },
    { kind: "trade_request", label: "Trade offers", on: true },
  ],
};

let device: ReturnType<typeof installFakePush> | null = null;
beforeEach(() => {
  fakeApi.reset();
  fakeApi.on("GET /push/", SETTINGS);
});
afterEach(() => {
  device?.uninstall();
  device = null;
  installState.mockReturnValue("none");
  toast.mockReset();
});

const turnOn = () => screen.findByRole("button", { name: "Turn on notifications on this device" });

describe("Account's Notifications", () => {
  it("is hidden while the server has push off", async () => {
    fakeApi.on("GET /push/", { enabled: false, public_key: null, kinds: [] });
    renderWithQueryClient(<NotificationsSection />);

    await waitFor(() => expect(fakeApi.calls()).toContain("GET /push/"));
    expect(screen.queryByRole("region", { name: "Notifications" })).not.toBeInTheDocument();
  });

  it("asks permission only on the tap, then subscribes with the server's key and saves the device", async () => {
    device = installFakePush({ permission: "granted" });
    fakeApi.on("POST /push/subscriptions/", { ok: true });
    const user = setupUser();
    renderWithQueryClient(<NotificationsSection />);

    const button = await turnOn();
    expect(device.requestPermission).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Send a test" })).not.toBeInTheDocument();
    await user.click(button);

    expect(device.requestPermission).toHaveBeenCalledTimes(1);
    expect(device.pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(KEY),
    });
    expect(fakeApi.requests()).toContainEqual({
      method: "POST",
      path: "/push/subscriptions/",
      body: {
        endpoint: "https://fcm.googleapis.com/fcm/send/device-1",
        keys: { p256dh: "p256", auth: "auth" },
      },
    });
    expect(await screen.findByRole("button", { name: "Turn off on this device" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Send a test" })).toBeInTheDocument();
  });

  it("turns this device off: the browser's subscription ends and the server drops it", async () => {
    device = installFakePush({ permission: "granted" });
    await device.pushManager.subscribe({ applicationServerKey: keyBytes(KEY) });
    fakeApi.on("POST /push/subscriptions/remove/", undefined);
    const user = setupUser();
    renderWithQueryClient(<NotificationsSection />);

    await user.click(await screen.findByRole("button", { name: "Turn off on this device" }));

    expect(await turnOn()).toBeInTheDocument();
    expect(fakeApi.bodyOf("POST /push/subscriptions/remove/")).toEqual({
      endpoint: "https://fcm.googleapis.com/fcm/send/device-1",
    });
  });

  it("says when the player blocked notifications, and subscribes nothing", async () => {
    device = installFakePush({ permission: "default" });
    device.requestPermission.mockResolvedValue("denied");
    const user = setupUser();
    renderWithQueryClient(<NotificationsSection />);

    await user.click(await turnOn());

    expect(await screen.findByText(BLOCKED_MESSAGE)).toBeInTheDocument();
    expect(device.pushManager.subscribe).not.toHaveBeenCalled();
    expect(fakeApi.calls()).not.toContain("POST /push/subscriptions/");
  });

  it("tells an iPhone in Safari to add the app to the Home Screen first", async () => {
    installState.mockReturnValue("ios");
    renderWithQueryClient(<NotificationsSection />);

    expect(await screen.findByText(IOS_INSTALL_FIRST)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Turn on/ })).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Battle invitations" })).toBeInTheDocument();
  });

  it("says when this browser has no push", async () => {
    renderWithQueryClient(<NotificationsSection />);

    expect(await screen.findByText(UNSUPPORTED)).toBeInTheDocument();
  });

  it("turns a kind off with the server's answer", async () => {
    device = installFakePush();
    fakeApi.on("PATCH /push/", {
      ...SETTINGS,
      kinds: [SETTINGS.kinds[0], { ...SETTINGS.kinds[1], on: false }],
    });
    const user = setupUser();
    renderWithQueryClient(<NotificationsSection />);

    const trades = await screen.findByRole("switch", { name: "Trade offers" });
    expect(trades).toHaveAttribute("aria-checked", "true");
    await user.click(trades);

    expect(fakeApi.bodyOf("PATCH /push/")).toEqual({ kinds: { trade_request: false } });
    await waitFor(() => expect(trades).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByRole("switch", { name: "Battle invitations" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  it("sends a test, saving this device again first", async () => {
    device = installFakePush({ permission: "granted" });
    await device.pushManager.subscribe({ applicationServerKey: keyBytes(KEY) });
    fakeApi.on("POST /push/subscriptions/", { ok: true });
    fakeApi.on("POST /push/test/", { sent: 2 });
    const user = setupUser();
    renderWithQueryClient(<NotificationsSection />);

    await user.click(await screen.findByRole("button", { name: "Send a test" }));

    await waitFor(() => expect(toast).toHaveBeenCalledWith("Sent to 2 devices."));
    expect(fakeApi.calls().slice(-2)).toEqual(["POST /push/subscriptions/", "POST /push/test/"]);
  });
});
