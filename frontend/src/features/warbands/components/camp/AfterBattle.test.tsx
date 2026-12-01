import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import AfterBattle from "./AfterBattle";
import type { OpenCamp } from "./camp-types";

vi.mock("./SellDialog", () => ({ default: () => null }));
vi.mock("./StillToDo", () => ({ default: () => null }));
vi.mock("./VeteransDialog", () => ({ default: () => null }));
vi.mock("@/features/battles/components/aftermath/PlaceRollPanel", () => ({ default: () => null }));
vi.mock("@/features/exploration/api/exploration-queries", () => ({
  useCampaignExplorationChart: () => ({ data: undefined }),
}));

const exploration = {
  diceCount: 2,
  diceValues: [3, 5],
  selectedDice: [true, true],
  resourceId: null,
  amountOverride: null,
  hasRolledAllDice: true,
};

const camp = {
  campaignId: 1,
  battleState: { battle: { id: 41 } },
  title: "Street Fight, Battle 3",
  subtitle: "Won against Ash Choir",
  aftermathPath: "/campaigns/1/battles/41/postbattle",
  draft: {
    unit_results: {},
    upkeep: { pay_upkeep: true, entries: {} },
    camp: {},
    finds: { gold_crowns: 20, items: [{ item_id: 2, name: "Rope", type: null, cost: 5 }] },
  },
  postgame: {
    explore: { exploration },
    locks: { explore: true, received: { shards: 8, resource: "Wyrdstone", gold: 20, items: 1 } },
  },
  save: vi.fn(),
  gold: 120,
  hirelings: [],
  resources: [],
  campaign: null,
  bought: false,
  focus: null,
  done: true,
  isMobile: false,
} as unknown as OpenCamp;

describe("AfterBattle", () => {
  afterEach(() => window.localStorage.clear());

  // William, 29 Nov 2026: collapsible, with the exploration result to refer back to
  it("shows the exploration result and camp, folds away and is dismissed", async () => {
    const user = setupUser();
    renderWithQueryClient(
      <MemoryRouter>
        <AfterBattle camp={camp} />
      </MemoryRouter>
    );

    expect(screen.getByText("8 Wyrdstone, 20 gc and 1 item: Rope")).toBeVisible();
    expect(screen.getByLabelText("Exploration dice")).toHaveTextContent("35");
    expect(screen.getByText("Buy items")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /After the battle/ }));
    expect(screen.queryByText("Buy items")).toBeNull();
    expect(screen.getByText("Street Fight, Battle 3")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("region", { name: "After the battle" })).toBeNull();
  });
});
