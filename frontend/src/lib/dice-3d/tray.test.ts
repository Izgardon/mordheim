import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { planRoll } from "./plan";

/** pollyroll mocked: jsdom has no WebGL. Each tray appends a canvas to its host, as the real one does. */
const { createDiceTray, made, supported } = vi.hoisted(() => {
  const made: Array<{ supported: boolean; playRoll: ReturnType<typeof vi.fn> }> = [];
  const supported = { value: true };
  const createDiceTray = vi.fn((host: HTMLElement, options: unknown) => {
    void options;
    const canvas = document.createElement("canvas");
    host.appendChild(canvas);
    const tray = {
      supported: supported.value,
      playRoll: vi.fn(async (event: unknown) => {
        void event;
        return { total: 0, modifier: 0, groups: [] };
      }),
      setSkin: vi.fn(),
      clear: vi.fn(),
      dispose: vi.fn(() => canvas.remove()),
    };
    made.push(tray);
    return tray;
  });
  return { createDiceTray, made, supported };
});
vi.mock("pollyroll/render", () => ({ createDiceTray }));

const look = { body: "#1f3a93", edge: "#16296a", label: "#f8eedb" };
const plan = planRoll({ dice: "D66", values: [35] })!;

async function freshTray() {
  vi.resetModules();
  return import("./tray");
}

beforeEach(() => {
  made.length = 0;
  createDiceTray.mockClear();
  supported.value = true;
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("the session's tray", () => {
  it("is made once, on the first roll, and shared by every roll after it", async () => {
    const tray = await freshTray();
    const host = document.body.appendChild(document.createElement("div"));

    expect(createDiceTray).not.toHaveBeenCalled();
    await tray.throwOnTray(host, plan, look);
    await tray.throwOnTray(host, plan, look);

    expect(createDiceTray).toHaveBeenCalledTimes(1);
    expect(createDiceTray.mock.calls[0][1]).toMatchObject({
      maxDpr: 2,
      reducedMotion: "auto",
      labels: { dF: ["1", "2", "3"] },
    });
    expect(made[0].playRoll).toHaveBeenCalledTimes(2);
    expect(tray.trayStatus()).toBe("ready");
  });

  it("lands the dice on our values, whatever the throw", async () => {
    const tray = await freshTray();
    const host = document.body.appendChild(document.createElement("div"));

    await tray.throwOnTray(host, plan, look);

    const event = made[0].playRoll.mock.calls[0][0];
    expect(event).toMatchObject({ v: 1, notation: "2d6", modifier: 0 });
    expect(event.dice).toEqual([
      { type: "d6", value: 3, group: 0, wave: 0 },
      { type: "d6", value: 5, group: 0, wave: 1 },
    ]);
    expect(event.seed).toMatch(/^[0-9a-f]{32}$/);
  });

  it("gives up a tray that can't draw, so the CSS dice take over", async () => {
    supported.value = false;
    const tray = await freshTray();
    const host = document.body.appendChild(document.createElement("div"));

    expect(await tray.throwOnTray(host, plan, look)).toBe(false);

    expect(tray.trayStatus()).toBe("unsupported");
    expect(host.querySelector("canvas")).toBeNull();
  });

  it("is thrown away when its WebGL context is lost, and the rolls read as numbers", async () => {
    const tray = await freshTray();
    const host = document.body.appendChild(document.createElement("div"));
    await tray.throwOnTray(host, plan, look);

    host.querySelector("canvas")!.dispatchEvent(new Event("webglcontextlost"));

    expect(tray.trayStatus()).toBe("lost");
    expect(host.querySelector("canvas")).toBeNull();
  });

  it("gives its GPU memory back when the page has been hidden a while", async () => {
    vi.useFakeTimers();
    const tray = await freshTray();
    const host = document.body.appendChild(document.createElement("div"));
    await tray.throwOnTray(host, plan, look);
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(tray.HIDDEN_DISPOSE_MS - 1);
    expect(host.querySelector("canvas")).not.toBeNull();
    vi.advanceTimersByTime(1);

    expect(host.querySelector("canvas")).toBeNull();
    expect(tray.trayStatus()).toBe("untried");
    hidden.mockRestore();
  });
});
