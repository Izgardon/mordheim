/**
 * Getting an item: a price's dice and a rare item's search take the dice rolled at the table, and
 * a rare item's search (above its price, William 22 Nov 2026) lets it into the basket when found,
 * or with No search ticked. A search locks once made, until Undo or another hero is picked.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { rollDie } from "@/lib/dice";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";
import { makeItem } from "@/test/warband-fixtures";

import type { ItemAvailability, WeaponMaterial } from "../types/item-types";
import AcquireForm from "./AcquireForm";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/dice", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/dice")>()),
  rollDie: vi.fn(),
}));

const SEARCH = "POST /warbands/30/rarity-rolls/";
const price = (change: Partial<ItemAvailability>): ItemAvailability => ({
  id: 21,
  label: "",
  cost: 25,
  dice: null,
  dice_multiplier: null,
  cost_note: "",
  rarity: null,
  for_everyone: true,
  warbands: [],
  note: "",
  ...change,
});
const searchers = [
  { id: 5, name: "Aldric", spent: false },
  { id: 6, name: "Bertolt", spent: true },
  { id: 7, name: "Casimir", spent: false },
];

const GROMRIL = {
  slug: "gromril",
  name: "Gromril",
  row_name: "Gromril Weapon",
  prefix: "Gromril",
  for_everyone: true,
  rarity: 11,
  price_note: "4 x Price",
  multiplier: 4,
  addition: null,
  rules: [],
  only: null,
  can_take: true,
  reason: "",
};
const show = (
  row: ItemAvailability,
  more: {
    firstKey?: string;
    bonus?: number;
    material?: WeaponMaterial;
    searchers?: typeof searchers;
  } = {}
) => {
  const onPick = vi.fn();
  const item = makeItem({
    id: 201,
    name: "Hunting Arrows",
    availabilities: [row],
    material_prices: { "21": { gromril: 100, silver: 85 } },
  });
  renderWithQueryClient(
    <AcquireForm
      warbandId={30}
      item={item}
      rows={[row]}
      startBonus={more.bonus ?? 1}
      recipients={[{ key: "stash", label: "Stash", target: { kind: "stash" }, count: 1 } as never]}
      firstKey={more.firstKey ?? null}
      searchers={more.searchers ?? searchers}
      material={more.material ?? null}
      isMobile={false}
      onPick={onPick}
    />
  );
  return onPick;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const who = () => within(screen.getByRole("group", { name: "Who searches" }));
const rolls = (...faces: number[]) =>
  faces.forEach((face) => vi.mocked(rollDie).mockReturnValueOnce(face));

describe("AcquireForm", () => {
  beforeEach(() => {
    vi.mocked(rollDie).mockReset();
    fakeApi.reset();
    fakeApi.on(SEARCH, { hero_id: 5, warnings: [] });
  });

  it("takes a price's dice typed in, as the roll does", async () => {
    const user = setupUser();
    const onPick = show(price({ dice: 2, dice_multiplier: 5 }));
    await user.type(screen.getByLabelText("First D6 rolled"), "3");
    await user.keyboard("4");
    expect(screen.getByLabelText("Price each for Hunting Arrows")).toHaveValue(60);
    await user.click(button(/Add to basket/));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ price: 60, diceRoll: 7 }));
    expect(rollDie).not.toHaveBeenCalled();
  });

  it("searches with the 2D6 typed in, its bonus added, and saves it", async () => {
    const user = setupUser();
    show(price({ rarity: 9 }));
    expect(screen.getByRole("status")).toHaveTextContent("Need 9+");
    await user.click(who().getByRole("button", { name: "Aldric" }));
    // the two boxes stand beside Search, always (William: no "or enter your dice")
    await user.type(screen.getByLabelText("First D6 rolled"), "5");
    await user.keyboard("3");
    expect(fakeApi.bodyOf(SEARCH)).toEqual({
      item_id: 201,
      hero_id: 5,
      roll: 8,
      modifier: 1,
      rarity: "Rare 9",
      success: true,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("+1 = 9 Found");
    expect(rollDie).not.toHaveBeenCalled();
  });

  it("rolls the search with no hero, and says when none was found", async () => {
    rolls(1, 2);
    const user = setupUser();
    show(price({ rarity: 9 }));
    await user.click(who().getByRole("button", { name: "No hero" }));
    await user.click(button("Search"));
    expect(fakeApi.bodyOf(SEARCH)).toMatchObject({ hero_id: null, roll: 3, success: false });
    expect(await screen.findByRole("status")).toHaveTextContent("+1 = 4 Not found");
  });

  // William, 22 Nov 2026: "the default searcher should be the first hero without a spent trading
  // action"
  it("starts on the first hero whose trading action is unspent", () => {
    show(price({ rarity: 9 }), { firstKey: "heroes:6" });
    expect(who().getByRole("button", { name: "Aldric" })).toHaveAttribute("aria-pressed", "true");
    expect(who().getByRole("button", { name: /Bertolt/ })).toHaveAttribute("aria-pressed", "false");
    expect(button("Search")).toBeEnabled();
  });

  it("starts on the hero the store was opened for while their action is unspent", () => {
    show(price({ rarity: 9 }), { firstKey: "heroes:7" });
    expect(who().getByRole("button", { name: "Casimir" })).toHaveAttribute("aria-pressed", "true");
  });

  it("waits for someone to search when every hero's action is spent", () => {
    show(price({ rarity: 9 }), { searchers: searchers.map((hero) => ({ ...hero, spent: true })) });
    expect(button("Search")).toBeDisabled();
    expect(who().getByRole("button", { name: /Aldric/ })).toHaveAttribute("aria-pressed", "false");
  });

  // William, 22 Nov 2026: "after a hero fails a trading action i should then be able to click on
  // another hero and try again"; 29 Nov 2026: "changing searcher should automatically allow
  // rolling again"
  it("locks a failed search until another hero is picked, who searches again", async () => {
    rolls(1, 1, 5, 4);
    const user = setupUser();
    show(price({ rarity: 9 }));
    await user.click(button("Search"));
    expect(await screen.findByRole("status")).toHaveTextContent("Aldric: +1 = 3 Not found");

    // locked: its dice shown, Aldric still picked, nothing to roll
    expect(button("Searched")).toBeDisabled();
    expect(screen.getByLabelText("First D6 rolled")).toHaveValue("1");
    expect(who().getByRole("button", { name: "Aldric" })).toHaveAttribute("aria-pressed", "true");
    expect(button("Raise the bonus")).toBeDisabled();

    await user.click(who().getByRole("button", { name: "Casimir" }));
    expect(screen.getByLabelText("First D6 rolled")).toHaveValue("");
    await user.click(button("Search"));

    expect(fakeApi.countOf(SEARCH)).toBe(2);
    expect(fakeApi.bodyOf(SEARCH)).toMatchObject({ hero_id: 7, roll: 9, success: true });
    expect(await screen.findByRole("button", { name: "Searched" })).toBeDisabled();
  });

  // William, 29 Nov 2026: "i think just rare-item rolls" lock until Undo, as a level-up does
  it("locks a typed search too, and Undo opens it for the same hero", async () => {
    const user = setupUser();
    show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    await user.type(screen.getByLabelText("First D6 rolled"), "6");
    await user.keyboard("6");
    expect(await screen.findByRole("button", { name: "Searched" })).toBeDisabled();
    expect(screen.getByLabelText("Second D6 rolled")).toHaveAttribute("readonly");
    expect(button(/Add to basket/)).toBeEnabled();

    await user.click(button("Undo"));

    expect(button("Search")).toBeEnabled();
    expect(screen.getByLabelText("First D6 rolled")).toHaveValue("");
    expect(who().getByRole("button", { name: "Aldric" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).not.toHaveTextContent("Found");
    expect(button(/Add to basket/)).toBeDisabled();
    expect(fakeApi.countOf(SEARCH)).toBe(1);
  });

  it("locks once found: the button reads Searched and the other searchers grey out", async () => {
    rolls(6, 6);
    const user = setupUser();
    show(price({ rarity: 9 }));
    await user.click(who().getByRole("button", { name: "Aldric" }));
    await user.click(button("Search"));

    expect(await screen.findByRole("button", { name: "Searched" })).toBeDisabled();
    expect(who().getByRole("button", { name: /Bertolt/ })).toBeDisabled();
    expect(who().getByRole("button", { name: "No hero" })).toBeDisabled();
    expect(who().getByRole("button", { name: "Aldric" })).toHaveAttribute("aria-pressed", "true");
    expect(button("Raise the bonus")).toBeDisabled();
    expect(fakeApi.countOf(SEARCH)).toBe(1);
  });

  it("starts the bonus on the variant's, and searches with the bonus as changed", async () => {
    rolls(3, 4);
    const user = setupUser();
    show(price({ rarity: 9 }), { firstKey: "heroes:5", bonus: 1 });
    const bonus = within(screen.getByRole("group", { name: "Search bonus" }));
    expect(bonus.getByText("+1")).toBeInTheDocument();
    await user.click(bonus.getByRole("button", { name: "Raise the bonus" }));
    expect(bonus.getByText("+2")).toBeInTheDocument();
    await user.click(button("Search"));
    expect(fakeApi.bodyOf(SEARCH)).toMatchObject({ roll: 7, modifier: 2, success: true });
  });

  it("adds a rare item to the basket only once it was found", async () => {
    rolls(5, 4);
    const user = setupUser();
    const onPick = show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    expect(button(/Add to basket/)).toBeDisabled();
    await user.click(button("Search"));
    expect(await screen.findByRole("status")).toHaveTextContent("Found");
    await user.click(button(/Add to basket/));
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ availabilityId: 21, price: 25, free: false })
    );
  });

  it("adds one not found when No search is ticked", async () => {
    rolls(1, 1);
    const user = setupUser();
    const onPick = show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    await user.click(button("Search"));
    expect(await screen.findByRole("status")).toHaveTextContent("Not found");
    expect(button(/Add to basket/)).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "No search" }));
    await user.click(button(/Add to basket/));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ price: 25 }));
  });

  it("needs no search for a free one", async () => {
    const user = setupUser();
    const onPick = show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    await user.click(screen.getByRole("checkbox", { name: "Free" }));
    expect(button("Search")).toBeDisabled();
    await user.click(button("Add to basket · free"));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ price: 0, free: true }));
    expect(fakeApi.countOf(SEARCH)).toBe(0);
  });

  it("puts the search above the price, with No search under the search's row", () => {
    show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    const search = button("Search");
    const noSearch = screen.getByRole("checkbox", { name: "No search" });
    const priceBox = screen.getByLabelText("Price each for Hunting Arrows");
    const before = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(search, noSearch)).toBe(true);
    expect(before(noSearch, priceBox)).toBe(true);
    expect(screen.getByLabelText("Second D6 rolled")).toBeInTheDocument();
  });

  it("shows the dice rolled in the boxes once found", async () => {
    rolls(5, 3);
    const user = setupUser();
    show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    await user.click(button("Search"));
    expect(await screen.findByRole("button", { name: "Searched" })).toBeDisabled();
    expect(screen.getByLabelText("First D6 rolled")).toHaveValue("5");
    expect(screen.getByLabelText("Second D6 rolled")).toHaveValue("3");
  });

  it("keeps the search open when it couldn't be saved", async () => {
    fakeApi.fail(SEARCH);
    rolls(6, 6);
    const user = setupUser();
    show(price({ rarity: 9 }), { firstKey: "heroes:5" });
    await user.click(button("Search"));
    expect(await screen.findByRole("button", { name: "Search" })).toBeEnabled();
    expect(button(/Add to basket/)).toBeDisabled();
  });
});

describe("AcquireForm materials", () => {
  beforeEach(() => {
    vi.mocked(rollDie).mockReset();
    fakeApi.reset();
    fakeApi.on(SEARCH, { hero_id: 5, warnings: [] });
  });

  it("prices the weapon through the material it was opened for, at the server's price", async () => {
    const user = setupUser();
    const onPick = show(price({}), { material: GROMRIL });

    expect(screen.getByLabelText("Price each for Hunting Arrows")).toHaveValue(100);
    await user.click(screen.getByRole("checkbox", { name: "No search" }));
    await user.click(button("Add to basket · 100 gc"));

    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ material: "gromril", price: 100 })
    );
  });

  it("rolls the material's rarity, not the weapon's", () => {
    show(price({ rarity: null }), { material: GROMRIL });

    // Common on its own, the weapon now needs the gromril search
    expect(screen.getByRole("group", { name: "Who searches" })).toBeInTheDocument();
  });

  it("never asks what a weapon bought on its own is made of", () => {
    show(price({}));

    expect(screen.queryByRole("group", { name: "Made of" })).not.toBeInTheDocument();
  });
});
