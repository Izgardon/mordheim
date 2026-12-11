/**
 * A unit card's accolades (William, 3 Dec 2026): closed, the small medals overlap, gold first, the
 * first six then "+N", hung on long ribbons from the card's top edge (William, 4 Dec 2026: "so they
 * kind of drape down from the top"), or just under Advance ready while it sits across that edge;
 * open, each medal with its name; tapping one says what it is and when and where he earned it,
 * linked to the battle. A henchmen group's closed card hangs its members' together.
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

/** The medals in a line, in the order drawn. */
const medals = (element: HTMLElement) =>
  [...element.querySelectorAll<HTMLElement>("[data-accolade]")].map(
    (medal) => medal.dataset.accolade
  );

beforeEach(() => {
  fakeApi.reset();
  fakeApi.on("GET /accolades/", ACCOLADE_REGISTRY);
});

describe("UnitAccolades", () => {
  // William, 11 Dec 2026: "just show a medal box on minimised card that can be clicked to see them
  // all as now. maybe just a generic medal with a number inside saying how many they have"
  it("counts every medal in one on a closed card, and opens them all", async () => {
    const user = setupUser();
    show({ kind: "hero", unit: makeHero({ name: "Aldric", accolades: EIGHT }) });

    const stack = await screen.findByRole("button", { name: /^Accolades: Massacre, Battlemage/ });
    expect(stack).toHaveTextContent("9");
    expect(medals(stack)).toEqual([]);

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

  it("lines up every medal on an open card, one opening its name, line, count and history", async () => {
    const user = setupUser();
    show({ kind: "hero", unit: makeHero({ name: "Aldric", accolades: EIGHT }) }, true);

    const line = await screen.findByRole("region", { name: "Accolades of Aldric" });
    expect(medals(line)).toEqual(EIGHT.map((entry) => entry.code));
    expect(within(line).queryByText(/^\+/)).toBeNull();
    expect(
      within(line)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"))
    ).toEqual([
      "Massacre",
      "Battlemage",
      "Veteran",
      "Gilded",
      "Giant Slayer ×2",
      "Kingslayer",
      "Sharpshooter",
      "First Blood",
    ]);

    await user.click(within(line).getByRole("button", { name: "Giant Slayer ×2" }));

    const sheet = screen.getByRole("dialog", { name: "Giant Slayer" });
    expect(within(sheet).getByText("Giant Slayer")).toBeInTheDocument();
    expect(within(sheet).getByText("Giant Slayer's line.")).toBeInTheDocument();
    expect(within(sheet).getByText("Earned 2 times")).toBeInTheDocument();
    const times = within(sheet).getAllByRole("listitem");
    expect(times.map((time) => time.textContent)).toEqual(["Battle 202/12/26", "Battle 707/12/26"]);
    expect(within(sheet).getByRole("link", { name: "Battle 7" })).toHaveAttribute(
      "href",
      "/campaigns/7/battles?battle=37"
    );
    expect(screen.queryByText("Massacre's line.")).toBeNull();
  });

  it("says once for an accolade earned once", async () => {
    const user = setupUser();
    show(
      { kind: "hero", unit: makeHero({ name: "Aldric", accolades: [held("veteran", 9)] }) },
      true
    );

    await user.click(await screen.findByRole("button", { name: "Veteran" }));

    expect(screen.getByText("Earned once")).toBeInTheDocument();
  });

  it("counts a henchmen group's members' medals together on its closed card", async () => {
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
    expect(stack).toHaveTextContent("3");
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
