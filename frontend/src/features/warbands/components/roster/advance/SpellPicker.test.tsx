/**
 * A lore's table has one spell on each roll; a spell with none shows "–" and is still picked by a
 * click, but a die never lands on it.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Spell } from "@/features/spells/types/spell-types";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import SpellPicker from "./SpellPicker";

const dice = vi.hoisted(() => ({ faces: [] as number[] }));
vi.mock("@/lib/dice", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/dice")>()),
  rollDie: () => dice.faces.shift() ?? 1,
}));

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const LORE = "Necromancy (Restless Dead)";
const visage: Spell = { id: 61, name: "Deathly Visage", type: LORE, dc: "6", roll: 6 };
const horror: Spell = { id: 62, name: "Living Horror", type: LORE, dc: "8", roll: null };
const awakening: Spell = { id: 63, name: "Spell of Awakening", type: LORE, dc: "Auto", roll: 1 };

describe("The spell picker", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /spells/?campaign_id=1", [visage, horror, awakening]);
  });

  it("shows a spell with no roll as – and picks it by a click; a roll lands only on its own row", async () => {
    const onChange = vi.fn();
    renderWithQueryClient(
      <SpellPicker campaignId={1} known={[awakening]} value={null} onChange={onChange} />
    );
    const user = setupUser();
    const table = await screen.findByRole("table", { name: `${LORE} spells` });
    await within(table).findByText("Living Horror");
    const rows = within(table).getAllByRole("row");
    expect(rows.map((row) => row.textContent)).toEqual([
      "D6SpellDifficulty",
      "1Spell of AwakeningAuto",
      "6Deathly Visage6",
      "–Living Horror8",
    ]);

    await user.click(within(table).getByRole("button", { name: "Living Horror" }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: "pick", spell: horror, known: false })
    );
    await user.type(screen.getByLabelText("D6 rolled"), "6");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: "roll", roll: 6, spell: visage })
    );
  });
});

describe("A prayer list", () => {
  it("heads its table Prayer", async () => {
    const rite: Spell = {
      id: 81,
      name: "Soulfire",
      type: "Prayers of Sigmar",
      dc: "9",
      roll: 3,
      is_prayer: true,
    };
    fakeApi.reset();
    fakeApi.on("GET /spells/?campaign_id=1", [rite]);
    renderWithQueryClient(
      <SpellPicker
        campaignId={1}
        known={[]}
        lores={["Prayers of Sigmar"]}
        value={null}
        onChange={vi.fn()}
      />
    );
    const table = await screen.findByRole("table", { name: "Prayers of Sigmar prayers" });
    expect(within(table).getAllByRole("row")[0]).toHaveTextContent("D6PrayerDifficulty");
  });
});

describe("Their lores first", () => {
  const bolt: Spell = { id: 71, name: "Fireball", type: "Lesser Magic", dc: "7", roll: 1 };
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /spells/?campaign_id=1", [visage, horror, awakening, bolt]);
  });

  it("offers the lores he casts from, and the rest greyed under Show all, still pickable", async () => {
    renderWithQueryClient(
      <SpellPicker
        campaignId={1}
        known={[]}
        lores={["Lesser Magic"]}
        value={null}
        onChange={vi.fn()}
      />
    );
    const user = setupUser();
    const lores = screen.getByRole("group", { name: "Lores" });
    expect(await within(lores).findByRole("button", { name: "Show all" })).toBeInTheDocument();
    expect(within(lores).getByRole("button", { name: "Lesser Magic" })).toBeInTheDocument();
    expect(within(lores).queryByRole("button", { name: LORE })).toBeNull();
    expect(screen.queryByText("They know no lore yet: any lore")).toBeNull();

    await user.click(within(lores).getByRole("button", { name: "Show all" }));
    await user.click(within(lores).getByRole("button", { name: LORE }));
    expect(screen.getByText("Not one of their lores")).toBeInTheDocument();
    expect(await screen.findByRole("table", { name: `${LORE} spells` })).toBeInTheDocument();
  });
});

// William, 24 Dec 2026: "its just a massive list of all the lores, it should be a searchable
// dropdown instead"
describe("No lore of his yet", () => {
  const bolt: Spell = { id: 71, name: "Fireball", type: "Lesser Magic", dc: "7", roll: 1 };

  it("offers any lore from a searchable dropdown, and another in its place", async () => {
    fakeApi.reset();
    fakeApi.on("GET /spells/?campaign_id=1", [visage, awakening, bolt]);
    const onChange = vi.fn();
    renderWithQueryClient(
      <SpellPicker campaignId={1} known={[]} value={null} onChange={onChange} />
    );
    const user = setupUser();
    expect(screen.getByText("They know no lore yet: any lore")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Lores" })).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();

    await user.click(screen.getByRole("combobox", { name: "Lore" }));
    expect(await screen.findByRole("option", { name: LORE })).toBeInTheDocument();
    await user.type(screen.getByRole("combobox", { name: "Lore" }), "lesser");
    expect(screen.getAllByRole("option").map((row) => row.textContent)).toEqual(["Lesser Magic"]);
    await user.click(screen.getByRole("option", { name: "Lesser Magic" }));

    expect(screen.queryByRole("listbox")).toBeNull();
    const table = screen.getByRole("table", { name: "Lesser Magic spells" });
    await user.click(within(table).getByRole("button", { name: "Fireball" }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: "roll", lore: "Lesser Magic", roll: 1, spell: bolt })
    );

    await user.click(screen.getByRole("button", { name: "Lore: Lesser Magic" }));
    await user.click(screen.getByRole("option", { name: LORE }));
    expect(screen.getByRole("table", { name: `${LORE} spells` })).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("lists every lore, however many there are", async () => {
    fakeApi.reset();
    fakeApi.on(
      "GET /spells/?campaign_id=1",
      Array.from({ length: 90 }, (_, n) => ({ ...bolt, id: 100 + n, type: `Lore ${n}` }))
    );
    renderWithQueryClient(
      <SpellPicker campaignId={1} known={[]} value={null} onChange={vi.fn()} />
    );
    await setupUser().click(screen.getByRole("combobox", { name: "Lore" }));
    await screen.findByRole("option", { name: "Lore 89" });
    expect(screen.getAllByRole("option")).toHaveLength(90);
  });
});

describe("A lore shorter than its die", () => {
  const THESPIAN = "Thespian Magic";
  const lines: Spell[] = [1, 2, 3].map((roll) => ({
    id: 90 + roll,
    name: `Line ${roll}`,
    type: THESPIAN,
    dc: "7",
    roll,
  }));
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /spells/?campaign_id=1", lines);
  });

  it("rolls again on a result with no spell, and says so of a typed one", async () => {
    const onChange = vi.fn();
    renderWithQueryClient(
      <SpellPicker campaignId={1} known={[]} lores={[THESPIAN]} value={null} onChange={onChange} />
    );
    const user = setupUser();
    const table = await screen.findByRole("table", { name: `${THESPIAN} spells` });
    await within(table).findByText("Line 3");
    dice.faces = [5, 4, 2];
    await user.click(screen.getByRole("button", { name: "Roll D6" }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: "roll", roll: 2, spell: lines[1] })
    );
    expect(screen.queryByText(/roll again/)).toBeNull();

    await user.type(screen.getByLabelText("D6 rolled"), "6");
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByText("No spell on a 6: roll again")).toBeInTheDocument();
  });
});
