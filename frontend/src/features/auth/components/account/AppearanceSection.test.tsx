import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DICE_3D_STORAGE_KEY, setDice3dEnabled } from "@/lib/dice-3d/settings";
import { setupUser } from "@/test/user-event";

import { AppearanceSection } from "./AppearanceSection";

afterEach(() => {
  setDice3dEnabled(true);
  window.localStorage.clear();
});

describe("AppearanceSection", () => {
  it("turns dice on the screen off and on for this device", async () => {
    const user = setupUser();
    render(<AppearanceSection />);
    const dice = screen.getByRole("switch", { name: "3D dice" });
    expect(dice).toHaveAttribute("aria-checked", "true");

    await user.click(dice);

    expect(dice).toHaveAttribute("aria-checked", "false");
    expect(window.localStorage.getItem(DICE_3D_STORAGE_KEY)).toBe("off");
  });
});
