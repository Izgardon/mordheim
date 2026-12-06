/**
 * A workshop warband's settings carry its colour and heraldry as a campaign's do (William, 6 Dec
 * 2026), each saved as it is picked and merged into the warband's sheet.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WarbandSheet } from "@/features/warbands/types/warband-sheet";
import type { Warband } from "@/features/warbands/types/warband-types";
import { queryKeys } from "@/lib/query-keys";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import WarbandSettingsDialog from "./WarbandSettingsDialog";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const warband: Warband = {
  id: 31,
  name: "The Gilded Wagon",
  warband_type: null,
  counts_as: [],
  campaign_id: 70,
  user_id: 1,
  dice_color: "#8b1a1a",
  banner: "pennant",
  sigil: "skull",
  sigil_color: "",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

describe("a workshop warband's settings", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("PATCH /warbands/31/", (body: unknown) => ({ ...warband, ...(body as object) }));
  });

  it("picks its colour and changes its banner", async () => {
    const user = setupUser();
    const { queryClient } = renderWithQueryClient(
      <WarbandSettingsDialog open onOpenChange={() => undefined} warband={warband} />
    );
    const key = queryKeys.campaign.warbandSheet(70, 31);
    queryClient.setQueryData(key, { warband } as unknown as WarbandSheet);

    expect(screen.getByRole("region", { name: "Colour" })).toBeInTheDocument();
    const heraldry = screen.getByRole("region", { name: "Heraldry" });
    await user.click(within(heraldry).getByRole("button", { name: "Edit banner" }));
    await user.click(screen.getByRole("radio", { name: "Scalloped" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(fakeApi.bodyOf("PATCH /warbands/31/")).toEqual({ banner: "scalloped" });
    expect(queryClient.getQueryData<WarbandSheet>(key)?.warband.banner).toBe("scalloped");
  });
});
