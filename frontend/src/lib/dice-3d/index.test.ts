import { afterEach, describe, expect, it, vi } from "vitest";

/** The stage mocked: what reaches it, and whether it is loaded at all. */
const stage = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock("./stage", () => stage);

// the app's tests mock this module (test/setup.ts); here it is the subject
const { setOwnDiceColour, showRoll } = await vi.importActual<typeof import("./index")>("./index");
const { setDice3dEnabled } = await import("./settings");

afterEach(() => {
  stage.show.mockClear();
  setDice3dEnabled(true);
  setOwnDiceColour(null);
  window.localStorage.clear();
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("showRoll", () => {
  it("throws a roll in the player's own colour unless it names one", async () => {
    setOwnDiceColour("#1f3a93");

    showRoll({ dice: "2D6", values: [3, 4] });
    showRoll({ dice: "D6", values: [6], colour: null });
    await settle();

    expect(stage.show).toHaveBeenNthCalledWith(1, {
      dice: "2D6",
      values: [3, 4],
      colour: "#1f3a93",
    });
    expect(stage.show).toHaveBeenNthCalledWith(2, { dice: "D6", values: [6], colour: null });
  });

  it("does nothing with dice off on this device", async () => {
    setDice3dEnabled(false);

    showRoll({ dice: "2D6", values: [3, 4] });
    await settle();

    expect(stage.show).not.toHaveBeenCalled();
  });
});
