import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WarbandHero } from "@/features/warbands/types/warband-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { CampaignLocation } from "../types";
import LocationVisit from "./LocationVisit";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const location = {
  id: 7,
  name: "Herbalist",
  min_heroes: 1,
  max_heroes: 1,
  heroes_text: "1 hero",
  takes_trading_action: true,
} as unknown as CampaignLocation;
const heroes = [
  { id: 1, name: "Ana", trading_action: true },
  { id: 2, name: "Bea", trading_action: true },
] as unknown as WarbandHero[];

beforeEach(() => fakeApi.reset());

describe("LocationVisit", () => {
  // William, 1 Dec 2026: "make it default to nobody picked and button greyed", and confirm first
  it("starts with nobody picked, Visit greyed, and asks before spending the trading action", async () => {
    const user = setupUser();
    fakeApi.on("POST /warbands/3/location-visits/", {
      message: "Ana visited the Herbalist.",
      warnings: [],
      heroes: [{ id: 1, trading_action: false }],
    });
    renderWithQueryClient(<LocationVisit location={location} warbandId={3} heroes={heroes} />);

    expect(screen.getByRole("button", { name: "Ana" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Visit" })).toBeDisabled();
    expect(screen.queryByText(/is for 1 hero/)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Ana" }));
    await user.click(screen.getByRole("button", { name: "Visit" }));
    expect(fakeApi.calls()).toEqual([]);
    expect(screen.getByText("Ana spends his trading action.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Visit" }));
    expect(fakeApi.requests()).toEqual([
      {
        method: "POST",
        path: "/warbands/3/location-visits/",
        body: { location_id: 7, hero_ids: [1] },
      },
    ]);
  });
});
