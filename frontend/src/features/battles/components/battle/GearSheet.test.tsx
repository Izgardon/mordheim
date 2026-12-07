import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PrebattleUnit } from "@/features/battles/components/prebattle/prebattle-types";
import { catalogueListKey } from "@/lib/catalogue-queries";
import { item } from "@/test/catalogue-fixtures";
import { createTestQueryClient, renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import GearSheet from "./GearSheet";

const unit = {
  key: "hero:2",
  id: 2,
  kind: "hero",
  displayName: "Black Fang",
  unitType: "Assassin",
  stats: {},
  items: [{ id: 31, name: "Holy Water", count: 1, singleUse: true }],
  singleUseItems: [{ id: 31, name: "Holy Water", quantity: 1 }],
  skills: [],
  spells: [],
  specials: [],
} as unknown as PrebattleUnit;

function renderSheet(canAct: boolean) {
  const onUse = vi.fn();
  renderWithQueryClient(
    <GearSheet
      campaignId={1}
      target={{ unit, tab: "gear" }}
      canAct={canAct}
      usedCount={() => 0}
      busyKey={null}
      onOpenChange={vi.fn()}
      onUse={onUse}
      onUndoUse={vi.fn()}
    />
  );
  return { onUse };
}

describe("GearSheet", () => {
  it("names the unit in full, never by a first word that may be a title", () => {
    renderSheet(true);

    expect(screen.getByRole("heading", { name: "Gear · Black Fang" })).toBeInTheDocument();
  });

  it("offers Use for a single-use item while the player can act", async () => {
    const user = setupUser();
    const { onUse } = renderSheet(true);

    await user.click(screen.getByRole("button", { name: /Holy Water/ }));
    await user.click(screen.getByRole("button", { name: "Use" }));

    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ key: "hero:2" }), 31);
  });

  it("offers no Use when it cannot act, as another warband's unit opens it", async () => {
    const user = setupUser();
    renderSheet(false);

    await user.click(screen.getByRole("button", { name: /Holy Water/ }));

    expect(screen.getByText(/once per battle/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use" })).toBeNull();
  });
});

describe("the spells quick reference", () => {
  it("leads each spell with its difficulty, and a spell or prayer with none with nothing", () => {
    // William, 7 Dec 2026: "make the DC more clear and pop more as thats the most important"
    const caster = {
      ...unit,
      spells: [
        { id: 7, name: "Hammer of Sigmar", dc: 7 },
        { id: 8, name: "Healing Hand", dc: "Auto" },
        { id: 9, name: "Potion of Speed", dc: "" },
      ],
    } as unknown as PrebattleUnit;
    renderWithQueryClient(
      <GearSheet
        campaignId={1}
        target={{ unit: caster, tab: "spells" }}
        canAct
        usedCount={() => 0}
        busyKey={null}
        onOpenChange={vi.fn()}
        onUse={vi.fn()}
        onUndoUse={vi.fn()}
      />
    );

    const hammer = screen.getByRole("button", { name: /Hammer of Sigmar/ });
    expect(hammer.firstElementChild).toHaveAccessibleName("Difficulty 7");
    expect(screen.getByRole("img", { name: "Difficulty Auto" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /^Difficulty/ })).toHaveLength(2);
    // the figure is the block's alone, never repeated in the line under the name
    expect(hammer).not.toHaveTextContent("Spell · 7");
  });
});

describe("the gear quick reference", () => {
  // William, 12 Nov 2026: "gear ref without the fluff"
  it("reads out an item's rules and leaves its flavour on its page", async () => {
    const user = setupUser();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(catalogueListKey(1, "items"), [
      item({
        id: 31,
        name: "Holy Water",
        flavour: "Blessed in the cathedral of Sigmar before the comet fell.",
        rules: [
          {
            id: 9,
            rule_id: null,
            shared: false,
            name: "Thrown",
            summary: "",
            text: "Strength 3, no armour save.",
            table: [],
          },
        ],
      }),
    ]);
    renderWithQueryClient(
      <GearSheet
        campaignId={1}
        target={{ unit, tab: "gear" }}
        canAct={false}
        usedCount={() => 0}
        busyKey={null}
        onOpenChange={vi.fn()}
        onUse={vi.fn()}
        onUndoUse={vi.fn()}
      />,
      { queryClient }
    );

    await user.click(screen.getByRole("button", { name: /Holy Water/ }));

    expect(screen.getByText(/Strength 3, no armour save\./)).toBeInTheDocument();
    expect(screen.queryByText(/Blessed in the cathedral/)).toBeNull();
    expect(screen.queryByText("About")).toBeNull();
  });

  // William, 22 Nov 2026: a beast's rules are its bestiary entry's specials, not item rules
  it("reads out an animal's profile and its beast's specials", async () => {
    const user = setupUser();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(catalogueListKey(1, "items"), [
      item({
        id: 31,
        name: "Polecat",
        type: "Animal",
        bestiary_entry: {
          id: 4,
          name: "Polecat",
          kind: "pet",
          has_profile: true,
          movement: 6,
          weapon_skill: 3,
          ballistic_skill: 0,
          strength: 2,
          toughness: 2,
          wounds: 1,
          initiative: 4,
          attacks: 1,
          leadership: 4,
          armour_save: null,
          specials: [{ id: 8, name: "Cat Friend (Polecat)", description: "Hates cats." }],
        },
      }),
    ]);
    const owner = {
      ...unit,
      items: [{ id: 31, name: "Polecat", count: 1, singleUse: false }],
      singleUseItems: [],
    };
    renderWithQueryClient(
      <GearSheet
        campaignId={1}
        target={{ unit: owner as PrebattleUnit, tab: "gear" }}
        canAct={false}
        usedCount={() => 0}
        busyKey={null}
        onOpenChange={vi.fn()}
        onUse={vi.fn()}
        onUndoUse={vi.fn()}
      />,
      { queryClient }
    );

    await user.click(screen.getByRole("button", { name: /Polecat/ }));

    expect(screen.getByText("Cat Friend (Polecat)")).toBeInTheDocument();
    expect(screen.getByText(/Hates cats\./)).toBeInTheDocument();
    expect(screen.getByText("WS")).toBeInTheDocument();
    expect(screen.queryByText("No rules written down.")).toBeNull();
  });
});

describe("the gear sheet's subtitles", () => {
  // William, 25 Nov 2026: "Why does heavy armour here not explain its armour save rule"
  it("gives each item its subtype and figures: a weapon's Str, armour's save, a mount's kind", () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(catalogueListKey(1, "items"), [
      item({
        id: 1,
        name: "Dagger",
        type: "Weapon",
        subtype: "Melee",
        strength: "As user",
        range: "Close Combat",
      }),
      item({
        id: 2,
        name: "Heavy Armour",
        type: "Armour",
        subtype: "Body Armour",
        save: "5+",
        strength: null,
        range: null,
      }),
      item({ id: 3, name: "Bow", type: "Weapon", subtype: "Ranged", strength: "3", range: '24"' }),
      item({
        id: 4,
        name: "Rhinox",
        type: "Animal",
        subtype: "Mount",
        strength: null,
        range: null,
      }),
    ]);
    const carrier = {
      ...unit,
      items: [1, 2, 3, 4].map((id) => ({ id, name: `Item ${id}`, count: 1 })),
      singleUseItems: [],
    } as unknown as PrebattleUnit;
    renderWithQueryClient(
      <GearSheet
        campaignId={1}
        target={{ unit: carrier, tab: "gear" }}
        canAct={false}
        usedCount={() => 0}
        busyKey={null}
        onOpenChange={vi.fn()}
        onUse={vi.fn()}
        onUndoUse={vi.fn()}
      />,
      { queryClient }
    );

    expect(screen.getByText("Melee · Str As user")).toBeInTheDocument();
    expect(screen.getByText("Armour · Save 5+")).toBeInTheDocument();
    expect(screen.getByText('Ranged · 24" · Str 3')).toBeInTheDocument();
    expect(screen.getByText("Mount")).toBeInTheDocument();
  });
});
