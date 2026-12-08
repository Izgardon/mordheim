/**
 * The stash: a click on an item shows its details at the foot of the panel (again hides them,
 * another item switches), while Equip, under its Heroes and Henchmen headings, moves the item
 * without opening them.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WhoCan } from "@/features/items/types/item-types";
import { catalogueListKey } from "@/lib/catalogue-queries";
import { queryKeys } from "@/lib/query-keys";
import { fakeApi } from "@/test/fake-api";
import { createTestQueryClient, renderWithQueryClient } from "@/test/query-test-utils";
import { pickOption } from "@/test/select";
import { setupUser } from "@/test/user-event";
import { makeHenchmenGroup, makeHero, makeItem, makeStashItem } from "@/test/warband-fixtures";

import type { RosterUnit } from "../roster/unit-view";
import StashPanel from "./StashPanel";
import { findView } from "@/test/surface-view";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const CAMPAIGN = 7;
const WARBAND = 30;
const price = (id: number, cost: number, rarity: number | null) => ({
  id,
  label: "",
  cost,
  dice: null,
  dice_multiplier: null,
  cost_note: "",
  rarity,
  for_everyone: true,
  warbands: [],
  note: "",
});
const sword = makeItem({
  id: 101,
  name: "Sword",
  type: "Weapon",
  subtype: "Melee",
  strength: "As user",
  flavour: "A trusty blade.",
  availabilities: [price(9, 10, null)],
  rules: [
    {
      id: 1,
      rule_id: 5,
      shared: true,
      name: "Parry",
      summary: "Parries one blow.",
      text: "Roll a D6 against the highest attack.",
      table: [],
    },
  ],
});
const halberd = makeItem({
  id: 102,
  name: "Halberd",
  type: "Weapon",
  subtype: "Melee",
  availabilities: [price(11, 10, null), price(12, 25, 6)],
});
const whoCan: WhoCan = {
  items: [
    { item_id: 101, availability_id: 9, options: [9], can_buy: true, reason: "" },
    { item_id: 102, availability_id: 12, options: [12], can_buy: true, reason: "" },
  ],
  hired_swords: [],
  dramatis_personae: [],
  skill_group_ids: [],
  special_skill_ids: [],
  materials: [],
};
const units: RosterUnit[] = [
  { kind: "henchmen_group", unit: makeHenchmenGroup({ id: 5, name: "Verminkin Pack" }) },
  { kind: "hero", unit: makeHero({ id: 1, name: "Vrask the Hidden" }) },
  { kind: "hero", unit: makeHero({ id: 2, name: "Krekk Blackfur" }) },
] as RosterUnit[];

function renderStash(onMove = vi.fn(), onSell = vi.fn()) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(queryKeys.campaign.warbandStash(CAMPAIGN, WARBAND), [
    makeStashItem({ id: 101, name: "Sword", cost: 10 }),
    makeStashItem({ id: 101, name: "Sword", cost: 40, material: "gromril" }),
    makeStashItem({ id: 102, name: "Halberd", cost: 10, quantity: 2, suggested_sale_price: 5 }),
  ]);
  queryClient.setQueryData(catalogueListKey(CAMPAIGN, "items"), [sword, halberd]);
  queryClient.setQueryData(queryKeys.campaign.warbandWhoCan(CAMPAIGN, WARBAND), whoCan);
  renderWithQueryClient(
    <StashPanel
      campaignId={CAMPAIGN}
      warbandId={WARBAND}
      open
      onOpenChange={vi.fn()}
      canEdit
      units={units}
      onMove={onMove}
      onSell={onSell}
    />,
    { queryClient }
  );
  return onMove;
}

beforeEach(() => fakeApi.reset());

describe("StashPanel", () => {
  it("shows a clicked item's details at the foot, switches to another and hides on a second click", async () => {
    const user = setupUser();
    renderStash();

    await user.click(screen.getByRole("button", { name: /^Sword/ }));
    const info = screen.getByRole("region", { name: "Sword" });
    expect(within(info).getByText("As user")).toBeInTheDocument();
    expect(within(info).getByText("10 gc")).toBeInTheDocument();
    expect(within(info).getByText("Common")).toBeInTheDocument();
    expect(within(info).getByText("Parry")).toBeInTheDocument();
    expect(within(info).getByText("Parries one blow.")).toBeInTheDocument();
    expect(info).not.toHaveTextContent("A trusty blade.");
    expect(screen.getByRole("button", { name: /^Sword/ })).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: /^Halberd/ }));
    expect(screen.queryByRole("region", { name: "Sword" })).not.toBeInTheDocument();
    // the price row the server picks for the warband
    const halberdInfo = screen.getByRole("region", { name: "Halberd" });
    expect(within(halberdInfo).getByText("25 gc")).toBeInTheDocument();
    expect(within(halberdInfo).getByText("Rare 6")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Halberd/ }));
    expect(screen.queryByRole("region", { name: "Halberd" })).not.toBeInTheDocument();
  });

  it("equips from its sectioned dropdown without opening the details", async () => {
    const user = setupUser();
    const onMove = renderStash();

    const equip = screen.getByRole("combobox", { name: "Equip Sword" });
    await user.click(equip);
    expect(screen.getByRole("group", { name: "Heroes" })).toHaveTextContent(
      "Vrask the HiddenKrekk Blackfur"
    );
    expect(screen.getByRole("group", { name: "Henchmen" })).toHaveTextContent("Verminkin Pack");
    expect(screen.queryByRole("group", { name: "Hired swords" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    await pickOption(user, equip, "Krekk Blackfur");

    expect(onMove).toHaveBeenCalledWith(101, { type: "hero", id: 2 }, 1, "");
    expect(screen.queryByRole("region", { name: "Sword" })).not.toBeInTheDocument();
  });
});

describe("Selling from the stash", () => {
  it("asks the price first, the suggested one in place, as a unit's item does", async () => {
    const user = setupUser();
    const onSell = vi.fn();
    renderStash(vi.fn(), onSell);
    const halberd = screen.getByRole("button", { name: /^Halberd/ }).closest("li")!;

    await user.click(within(halberd).getByRole("button", { name: "Sell" }));
    // one tap sold it at once before, at a price nobody saw
    expect(onSell).not.toHaveBeenCalled();
    const price = within(halberd).getByLabelText("Sale price");
    expect(price).toHaveValue(5);
    await user.clear(price);
    await user.type(price, "7");
    await user.click(within(halberd).getByRole("button", { name: "Sell for 7 gc" }));

    expect(onSell).toHaveBeenCalledWith(expect.objectContaining({ id: 102 }), 7);
  });

  // William, 6 Dec 2026: "dont need to see the equip dropdown when selling but also need a way to
  // back out of selling"
  it("hides Equip while the sale is priced, and Cancel backs out with nothing sold", async () => {
    const user = setupUser();
    const onSell = vi.fn();
    renderStash(vi.fn(), onSell);
    const halberd = screen.getByRole("button", { name: /^Halberd/ }).closest("li")!;
    expect(within(halberd).getByRole("combobox", { name: /^Equip/ })).toBeInTheDocument();

    await user.click(within(halberd).getByRole("button", { name: "Sell" }));
    expect(within(halberd).queryByRole("combobox", { name: /^Equip/ })).not.toBeInTheDocument();

    await user.click(within(halberd).getByRole("button", { name: "Cancel sale" }));
    expect(within(halberd).queryByLabelText("Sale price")).not.toBeInTheDocument();
    expect(within(halberd).getByRole("combobox", { name: /^Equip/ })).toBeInTheDocument();
    expect(within(halberd).getByRole("button", { name: "Sell" })).toBeInTheDocument();
    expect(onSell).not.toHaveBeenCalled();
  });
});

describe("StashPanel materials", () => {
  it("lists a copy made of a material as its own row, under the name the server gives it", () => {
    renderStash();

    expect(screen.getByRole("button", { name: /^Gromril Sword/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Sword/ })).toBeInTheDocument();
  });

  it("never offers to make a copy the warband owns of something", () => {
    renderStash();

    // an item is never transformed (William, 20 Nov 2026): the store's material rows are the only way
    expect(screen.queryByRole("button", { name: /Silver/ })).not.toBeInTheDocument();
  });

  it("equips the copies of the material the row names", async () => {
    const user = setupUser();
    const onMove = renderStash();

    const equip = screen.getByRole("combobox", { name: "Equip Gromril Sword" });
    await pickOption(user, equip, "Vrask the Hidden");

    expect(onMove).toHaveBeenCalledWith(101, { type: "hero", id: 1 }, 1, "gromril");
  });
});

// William, 25 Nov 2026: a creature in the stash turns into henchmen from its opened details
describe("A creature in the stash", () => {
  const wardog = makeItem({
    id: 210,
    name: "Wardog",
    type: "Animal",
    beast_kind: "creature",
    bestiary_entry: { id: 50, name: "Wardog", kind: "creature" } as never,
  });

  it("makes henchmen of its copies, a new group by default", async () => {
    fakeApi.on(`POST /warbands/${WARBAND}/beasts/recruit/`, {
      group: makeHenchmenGroup({ id: 8, name: "Wardog", source_beast_id: 50 }),
      source: null,
      stash_item: null,
      removed_stash_item_id: 210,
      summary: {},
      warnings: [],
    });
    const queryClient = createTestQueryClient();
    const stashKey = queryKeys.campaign.warbandStash(CAMPAIGN, WARBAND);
    queryClient.setQueryData(stashKey, [
      makeStashItem({ id: 210, name: "Wardog", cost: 15, quantity: 3, beast_kind: "creature" }),
    ]);
    queryClient.setQueryData(catalogueListKey(CAMPAIGN, "items"), [wardog]);
    queryClient.setQueryData(queryKeys.campaign.warbandWhoCan(CAMPAIGN, WARBAND), whoCan);
    const hounds = makeHenchmenGroup({ id: 6, name: "Hounds", source_beast_id: 50 });
    renderWithQueryClient(
      <StashPanel
        campaignId={CAMPAIGN}
        warbandId={WARBAND}
        open
        onOpenChange={vi.fn()}
        canEdit
        units={[...units, { kind: "henchmen_group", unit: hounds }]}
        onMove={vi.fn()}
        onSell={vi.fn()}
      />,
      { queryClient }
    );
    const user = setupUser();

    await user.click(screen.getByRole("button", { name: /^Wardog/ }));
    await user.click(screen.getByRole("button", { name: "Recruit" }));
    // it takes over the stash's frame (William, 7 Dec 2026)
    const sheet = await findView("Recruit");
    // only a group of the same beast can take them in
    expect(within(sheet).getByRole("button", { name: /^Hounds/ })).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: /Verminkin/ })).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Recruit 3 henchmen" }));

    expect(fakeApi.bodyOf(`POST /warbands/${WARBAND}/beasts/recruit/`)).toEqual({
      source: { type: "stash", item_id: 210 },
      quantity: 3,
      target: { new: {} },
    });
    expect(queryClient.getQueryData(stashKey)).toEqual([]);
  });
});
