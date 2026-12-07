/**
 * Settings → Your warband's Heraldry (William, 6 Dec 2026: "it should then sit in your warband
 * settings"): the banner it flies, the editor to raise or change it, and nothing to change in an
 * archived campaign.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Warband } from "@/features/warbands/types/warband-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import HeraldryCard from "./HeraldryCard";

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
  dice_color: "#1f3a93",
  banner: "",
  sigil: "",
  sigil_color: "",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};
const onSaved = vi.fn();
const show = (warband: Partial<Warband> = {}, canEdit = true) =>
  renderWithQueryClient(
    <HeraldryCard warband={{ ...base, ...warband }} canEdit={canEdit} onSaved={onSaved} />
  );

describe("the warband's heraldry in Settings", () => {
  beforeEach(() => {
    fakeApi.reset();
    onSaved.mockReset();
    fakeApi.on("PATCH /warbands/9/", (body: unknown) => ({ ...base, ...(body as object) }));
  });

  it("offers to raise a banner while it flies none", async () => {
    const user = setupUser();
    show();
    expect(screen.queryByRole("img", { name: "Your banner" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Raise your banner" }));
    expect(screen.getByRole("heading", { name: "Raise your banner" })).toBeInTheDocument();
  });

  it("shows the banner it flies, in its colours, and edits it", async () => {
    const user = setupUser();
    show({ banner: "gonfalon", sigil: "eagle", sigil_color: "#ffffff" });
    const banner = screen.getByRole("img", { name: "Your banner" });
    expect(banner).toHaveAttribute("data-banner", "gonfalon");
    expect(banner.querySelector("path")).toHaveStyle({ fill: "#1f3a93" });
    expect(banner.querySelector('svg[data-sigil="eagle"]')).toHaveStyle({ color: "#ffffff" });

    await user.click(screen.getByRole("button", { name: "Edit banner" }));
    const shapes = screen.getByRole("radiogroup", { name: "Shape" });
    await user.click(within(shapes).getByRole("radio", { name: "Shield" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(fakeApi.bodyOf("PATCH /warbands/9/")).toEqual({ banner: "shield" });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ banner: "shield" }));
  });

  it("changes nothing in an archived campaign", () => {
    show({ banner: "pennant", sigil: "rat" }, false);
    expect(screen.getByRole("img", { name: "Your banner" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
