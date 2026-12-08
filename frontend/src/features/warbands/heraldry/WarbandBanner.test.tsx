/**
 * The warband page's banner (William, 6 Dec 2026: "Can we make it intuitive to add your banner when
 * on the page"): nothing for a reader until one is raised, a quiet Raise your banner for its
 * editors that opens the heraldry editor, and a raised banner its editors tap to change.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Warband } from "@/features/warbands/types/warband-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { WarbandBanner } from "./WarbandBanner";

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
const show = (warband: Partial<Warband>, canEdit: boolean) =>
  renderWithQueryClient(
    <WarbandBanner warband={{ ...base, ...warband }} canEdit={canEdit} onSaved={onSaved} />
  );

describe("the warband's banner on its page", () => {
  beforeEach(() => {
    fakeApi.reset();
    onSaved.mockReset();
    fakeApi.on("PATCH /warbands/9/", (body: unknown) => ({ ...base, ...(body as object) }));
  });

  it("shows a reader nothing until one is raised, then the banner", () => {
    const { container, unmount } = show({}, false);
    expect(container).toBeEmptyDOMElement();
    unmount();
    show({ banner: "pennant", sigil: "wolf" }, false);
    expect(screen.getByRole("img", { name: "The Black Eagles's banner" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lets its player raise one from the page: a swallowtail with a skull to start, sent whole", async () => {
    const user = setupUser();
    show({}, true);
    await user.click(screen.getByRole("button", { name: "Raise your banner" }));
    const shapes = screen.getByRole("radiogroup", { name: "Shape" });
    expect(within(shapes).getByRole("radio", { name: "Swallowtail" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await user.click(within(shapes).getByRole("radio", { name: "Oriflamme" }));
    const inks = screen.getByRole("radiogroup", { name: "Sigil colour" });
    await user.click(within(inks).getByRole("radio", { name: "Gold" }));
    await user.click(screen.getByRole("button", { name: "Raise banner" }));

    expect(fakeApi.bodyOf("PATCH /warbands/9/")).toEqual({
      banner: "oriflamme",
      sigil: "skull",
      sigil_color: "#d4a73c",
      dice_color: "#1f3a93",
    });
    expect(onSaved).toHaveBeenCalledWith({
      banner: "oriflamme",
      sigil: "skull",
      sigil_color: "#d4a73c",
      dice_color: "#1f3a93",
    });
  });

  it("opens the editor on a raised banner, sends only what changed, and takes it down", async () => {
    const user = setupUser();
    show({ banner: "pennant", sigil: "wolf" }, true);
    await user.click(screen.getByRole("button", { name: "Change your banner" }));
    await user.click(screen.getByRole("radio", { name: "Raven" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(fakeApi.bodyOf("PATCH /warbands/9/")).toEqual({ sigil: "raven" });

    await user.click(screen.getByRole("button", { name: "Change your banner" }));
    await user.click(screen.getByRole("button", { name: "Take down" }));
    // asked first, in the editor's own footer (William, 7 Dec 2026)
    const ask = screen.getByRole("alertdialog", { name: "Take down your banner?" });
    await user.click(within(ask).getByRole("button", { name: "Take down" }));
    expect(onSaved).toHaveBeenLastCalledWith(expect.objectContaining({ banner: "" }));
  });
});
