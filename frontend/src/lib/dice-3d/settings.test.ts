import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DICE_3D_STORAGE_KEY, dice3dEnabled, setDice3dEnabled, useDice3dEnabled } from "./settings";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("dice on the screen, per device", () => {
  it("is on until turned off, and remembered", () => {
    expect(dice3dEnabled()).toBe(true);

    setDice3dEnabled(false);

    expect(window.localStorage.getItem(DICE_3D_STORAGE_KEY)).toBe("off");
    expect(dice3dEnabled()).toBe(false);
  });

  it("reads as on when storage can't be read, and holds a change for the page", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(dice3dEnabled()).toBe(true);

    setDice3dEnabled(false);

    expect(dice3dEnabled()).toBe(false);
    vi.restoreAllMocks();
    setDice3dEnabled(true);
  });

  it("re-renders the switch when it changes", () => {
    const { result } = renderHook(() => useDice3dEnabled());
    expect(result.current).toBe(true);

    act(() => setDice3dEnabled(false));

    expect(result.current).toBe(false);
  });
});
