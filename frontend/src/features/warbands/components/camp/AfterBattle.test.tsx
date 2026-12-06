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

const show = (over: Partial<OpenCamp> = {}) =>
  renderWithQueryClient(
    <MemoryRouter>
      <AfterBattle camp={{ ...camp, ...over }} />
    </MemoryRouter>
  );

describe("AfterBattle", () => {
  afterEach(() => window.localStorage.clear());

  // William, 4 Dec 2026: "it shouldnt be minimisable on web ... lets remove the 'after the battle'
  // line. explore section should just show the dice boxes with a button or dropdown that shows what
  // that result was"
  it("on the web heads with the battle alone, never folds, and shows explore's dice with its result on demand", async () => {
    const user = setupUser();
    show();

    expect(screen.queryByText("After the battle")).toBeNull();
    expect(screen.getByText("Street Fight, Battle 3")).toBeVisible();
    // the ember's attention trim runs down the whole open card, head and rows (William, 6 Dec 2026:
    // "isn't as intense as it needs to be", then "Can the gradient on the dropdown section there
    // carry on throughout the card when expanded")
    const trimmed = screen
      .getByRole("region", { name: "After the battle" })
      .querySelector('[data-attention="after-battle"]');
    expect(trimmed).toHaveTextContent("Street Fight, Battle 3");
    expect(trimmed).toHaveTextContent("Buy items");
    expect(screen.queryByRole("button", { name: /fold away/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Open the post battle" })).toHaveAttribute(
      "href",
      "/campaigns/1/battles/41/postbattle"
    );
    expect(screen.getByLabelText("Exploration dice")).toHaveTextContent("35");
    expect(screen.queryByText("8 Wyrdstone, 20 gc and 1 item: Rope")).toBeNull();
    expect(screen.getByText("Buy items")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Result" }));
    expect(screen.getByText("8 Wyrdstone, 20 gc and 1 item: Rope")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("region", { name: "After the battle" })).toBeNull();
  });

  it("folds away on a phone", async () => {
    const user = setupUser();
    show({ isMobile: true });

    expect(screen.getByText("Buy items")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /fold away/ }));
    expect(screen.queryByText("Buy items")).toBeNull();
    expect(screen.getByText("Street Fight, Battle 3")).toBeVisible();
  });
});
