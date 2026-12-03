/**
 * A unit card's accolades (William, 3 Dec 2026): closed, the small medals overlap in a stack, gold
 * first, the first six then "+N"; open, each medal with its name; tapping one says what it is and
 * when and where he earned it, linked to the battle. A henchmen group's closed card stacks its
 * members' together.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { ACCOLADE_REGISTRY, held } from "@/test/accolade-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";
import { makeHero, makeVeteranHenchmenGroup } from "@/test/warband-fixtures";

import UnitAccolades from "./UnitAccolades";
import type { RosterUnit } from "./unit-view";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const campaign = { id: 7, accolades: true } as CampaignSummary;
const EIGHT = [
  held("massacre", 4),
  held("battlemage", 5),
  held("veteran", 9),
  held("gilded", 9),
  held("giant_slayer", 2, 7),
  held("kingslayer", 3),
  held("sharpshooter", 1),
  held("first_blood", 1),
];

const show = (entry: RosterUnit, open = false, shown: CampaignSummary | null = campaign) =>
  renderWithQueryClient(
    <MemoryRouter>
      <UnitAccolades entry={entry} open={open} campaign={shown} />
    </MemoryRouter>
  );

/** The medals themselves (each holds its icon's own svg too). */
const medals = (element: HTMLElement) => element.querySelectorAll('svg[viewBox="0 0 100 140"]');

beforeEach(() => {
  fakeApi.reset();
  fakeApi.on("GET /accolades/", ACCOLADE_REGISTRY);
});

describe("UnitAccolades", () => {
  it("stacks the first six on a closed card, then +N, and opens them all", async () => {
    const user = setupUser();
    show({ kind: "hero", unit: makeHero({ name: "Aldric", accolades: EIGHT }) });

    const stack = await screen.findByRole("button", { name: /^Accolades: Massacre, Battlemage/ });
    expect(medals(stack)).toHaveLength(6);
    expect(within(stack).getByText("+2")).toBeInTheDocument();

    await user.click(stack);

    const giant = screen.getByText("Giant Slayer").closest("li")!;
    expect(giant.textContent).toContain("Giant Slayer×2");
    expect(within(giant).getByText("Giant Slayer's line.")).toBeInTheDocument();
    expect(within(giant).getByRole("link", { name: /^Battle 7 · / })).toHaveAttribute(
      "href",
      "/campaigns/7/battles?battle=37"
    );
    expect(within(giant).getByRole("link", { name: /^Battle 2 · / })).toBeInTheDocument();
  });

  it("names each medal on an open card, one opening what it is", async () => {
    const user = setupUser();
    show({ kind: "hero", unit: makeHero({ name: "Aldric", accolades: EIGHT.slice(0, 3) }) }, true);

    const shelf = await screen.findByRole("region", { name: "Accolades of Aldric" });
    expect(
      within(shelf)
        .getAllByRole("button")
        .map((button) => button.textContent)
    ).toEqual(["Massacre", "Battlemage", "Veteran"]);

    await user.click(within(shelf).getByRole("button", { name: "Veteran: what it is" }));

    expect(screen.getByText("Veteran's line.")).toBeInTheDocument();
    expect(screen.queryByText("Massacre's line.")).toBeNull();
  });

  it("stacks a henchmen group's members' together on its closed card", async () => {
    const group = makeVeteranHenchmenGroup({
      henchmen: [
        { id: 61, name: "Blade One", dead: false, accolades: [held("kingslayer", 3)] },
        {
          id: 62,
          name: "Blade Two",
          dead: false,
          accolades: [held("massacre", 4), held("kingslayer", 5)],
        },
      ],
    });
    show({ kind: "henchmen_group", unit: group });

    const stack = await screen.findByRole("button", { name: "Accolades: Massacre, Kingslayer" });
    expect(medals(stack)).toHaveLength(2);
    expect(stack.textContent).toContain("×2");
  });

  it("shows none while the campaign has them off, or when he has none", async () => {
    show({ kind: "hero", unit: makeHero({ accolades: EIGHT }) }, false, {
      ...campaign,
      accolades: false,
    });
    show({ kind: "hero", unit: makeHero({ accolades: [] }) });

    await waitFor(() => expect(fakeApi.calls()).toContain("GET /accolades/"));
    expect(screen.queryByRole("button", { name: /^Accolades/ })).toBeNull();
  });
});
