import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cubeFaces } from "./css-dice";
import { planRoll } from "./plan";

/** The WebGL tray mocked (jsdom has none): its status and its throw are the test's. */
const tray = vi.hoisted(() => ({
  webgl2: true,
  status: "untried" as "untried" | "ready" | "unsupported" | "lost",
  throwOnTray: vi.fn(async (host: HTMLElement, plan: unknown, look: unknown) => {
    void host;
    void plan;
    void look;
    return true;
  }),
  clearTray: vi.fn(),
}));
vi.mock("./tray", () => ({
  hasWebGL2: () => tray.webgl2,
  trayStatus: () => tray.status,
  throwOnTray: tray.throwOnTray,
  clearTray: tray.clearTray,
}));

const reduced = (on: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: on && query.includes("reduce"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList
  );

async function freshStage() {
  vi.resetModules();
  return import("./stage");
}

const overlay = () => document.querySelector<HTMLElement>(".d3d-overlay");

beforeEach(() => {
  vi.useFakeTimers();
  tray.webgl2 = true;
  tray.status = "untried";
  tray.throwOnTray.mockClear();
  tray.clearTray.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("the dice overlay", () => {
  it("throws on the tray, reads the result out once the dice land, holds it, then fades", async () => {
    const stage = await freshStage();

    const shown = stage.show({ dice: "2D6+1", values: [3, 5], reason: "Rout", colour: "#1f3a93" });
    expect(overlay()?.dataset.state).toBe("throw");
    expect(overlay()?.dataset.renderer).toBe("webgl");
    await vi.advanceTimersByTimeAsync(0);

    expect(overlay()?.dataset.state).toBe("read");
    expect(overlay()?.querySelector(".d3d-total")?.textContent).toBe("9");
    expect(overlay()?.querySelector(".d3d-detail")?.textContent).toBe("2D6+1 · 3, 5");
    expect(tray.throwOnTray.mock.calls[0][2]).toMatchObject({ body: "#1f3a93" });

    await vi.advanceTimersByTimeAsync(stage.HOLD_MS);
    expect(overlay()?.dataset.state).toBe("fade");
    await vi.advanceTimersByTimeAsync(stage.FADE_MS);
    await shown;
    expect(overlay()?.dataset.state).toBe("off");
    expect(tray.clearTray).toHaveBeenCalled();
  });

  it("takes no pointer, so the page under it stays usable", async () => {
    const stage = await freshStage();
    void stage.show({ dice: "D6", values: [4] });

    expect(getComputedStyle(overlay()!).pointerEvents).toBe("none");
    expect(overlay()?.querySelector(".d3d-table")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("throws our CSS cubes where there is no WebGL2", async () => {
    tray.webgl2 = false;
    reduced(false);
    const stage = await freshStage();

    void stage.show({ dice: "D66", values: [35] });
    await vi.advanceTimersByTimeAsync(0);

    expect(tray.throwOnTray).not.toHaveBeenCalled();
    expect(overlay()?.dataset.renderer).toBe("css");
    const faces = [...document.querySelectorAll<HTMLElement>(".d3d-cube")].map(
      (cube) => cube.dataset.face
    );
    expect(faces).toEqual(["3", "5"]);
    expect(overlay()?.dataset.state).toBe("throw");
    await vi.advanceTimersByTimeAsync(2000);
    expect(overlay()?.dataset.state).toBe("read");
  });

  it("lands the CSS dice at once under reduced motion", async () => {
    tray.webgl2 = false;
    reduced(true);
    const stage = await freshStage();

    void stage.show({ dice: "D20", values: [17] });
    await vi.advanceTimersByTimeAsync(0);

    expect(document.querySelector(".d3d-token")?.textContent).toBe("17");
    expect(overlay()?.dataset.state).toBe("read");
  });

  it("reads the numbers alone once the tray lost its GPU", async () => {
    tray.status = "lost";
    const stage = await freshStage();

    void stage.show({ dice: "3D6", values: [1, 2, 3] });
    await vi.advanceTimersByTimeAsync(0);

    expect(overlay()?.dataset.renderer).toBe("numbers");
    expect(tray.throwOnTray).not.toHaveBeenCalled();
    expect(document.querySelector(".d3d-cube")).toBeNull();
    expect(overlay()?.querySelector(".d3d-total")?.textContent).toBe("6");
  });

  it("names another player's roll to a screen reader, and only his", async () => {
    const stage = await freshStage();

    void stage.show({ dice: "D6", values: [2], who: "Anna · Rats" });
    await vi.advanceTimersByTimeAsync(0);
    expect(overlay()?.getAttribute("role")).toBe("status");
    expect(overlay()?.querySelector(".d3d-who")?.textContent).toBe("Anna · Rats");

    void stage.show({ dice: "D6", values: [2] });
    await vi.advanceTimersByTimeAsync(0);
    expect(overlay()?.getAttribute("role")).toBeNull();
  });

  it("lets a newer roll take the overlay over", async () => {
    const stage = await freshStage();

    void stage.show({ dice: "D6", values: [2] });
    await vi.advanceTimersByTimeAsync(300);
    void stage.show({ dice: "D6", values: [5] });
    // past the first roll's hold, within the second's
    await vi.advanceTimersByTimeAsync(stage.HOLD_MS - 100);

    expect(document.querySelectorAll(".d3d-overlay")).toHaveLength(1);
    expect(overlay()?.querySelector(".d3d-total")?.textContent).toBe("5");
    expect(overlay()?.dataset.state).toBe("read");
  });

  it("shows nothing for a roll it can't throw", async () => {
    const stage = await freshStage();

    await stage.show({ dice: "D6", values: [9] });

    expect(overlay()).toBeNull();
  });
});

describe("cubeFaces", () => {
  it("turns a D66 into its tens then units, and a D3 into one of its two marked faces", () => {
    expect(cubeFaces(planRoll({ dice: "2D66", values: [35, 61] })!)).toEqual([3, 5, 6, 1]);
    expect(cubeFaces(planRoll({ dice: "D3", values: [2] })!, () => 0.9)).toEqual([4]);
    expect(cubeFaces(planRoll({ dice: "D3", values: [2] })!, () => 0.1)).toEqual([3]);
    expect(cubeFaces(planRoll({ dice: "D20", values: [12] })!)).toBeNull();
  });
});
