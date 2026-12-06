/**
 * Settings → Your warband's Colour (William, 4 Dec 2026: "add the dice colour picker in warband
 * settings"; its banner's too since 6 Dec 2026): a swatch saves as it is picked, the model's
 * default reads as the theme's colour, Try throws two dice in the colour, and an archived campaign
 * changes nothing.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Warband } from "@/features/warbands/types/warband-types";
import { showRoll } from "@/lib/dice-3d";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import ColourCard from "./ColourCard";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const base: Warband = {
  id: 9,
  name: "The Black Eagles",
  warband_type: null,
  counts_as: [],
  campaign_id: 7,
  user_id: 1,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
const onSaved = vi.fn();
const show = (dice_color: string | null, canEdit = true) =>
  renderWithQueryClient(
    <ColourCard warband={{ ...base, dice_color }} canEdit={canEdit} onSaved={onSaved} />
  );

describe("the warband's colour in Settings", () => {
  beforeEach(() => {
    fakeApi.reset();
    onSaved.mockReset();
    vi.mocked(showRoll).mockClear();
    fakeApi.on("PATCH /warbands/9/", (body: unknown) => ({ id: 9, ...(body as object) }));
  });

  it("reads the model's default as the theme's colour and saves a swatch as it is picked", async () => {
    const user = setupUser();
    show("#2e8555");
    expect(screen.getByRole("region", { name: "Dice colour" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Theme colour" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    await user.click(screen.getByRole("radio", { name: "Blood red" }));
    expect(fakeApi.bodyOf("PATCH /warbands/9/")).toEqual({ dice_color: "#8b1a1a" });
    expect(onSaved).toHaveBeenCalledWith({ dice_color: "#8b1a1a" });
  });

  it("throws two dice in the colour on Try", async () => {
    const user = setupUser();
    show("#1f3a93");
    expect(screen.getByRole("radio", { name: "Royal blue" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await user.click(screen.getByRole("button", { name: "Try" }));
    expect(showRoll).toHaveBeenCalledWith(
      expect.objectContaining({ dice: "2D6", colour: "#1f3a93" })
    );
  });

  it("changes nothing in an archived campaign", () => {
    show("#2e8555", false);
    expect(screen.getByRole("radio", { name: "Gold" })).toBeDisabled();
    expect(screen.getByLabelText("Other dice colour")).toBeDisabled();
  });
});
