/**
 * A closed card lists everything a unit has, a line per kind captioned by its icon (William,
 * 8 Nov 2026: "in the simple cards, can we show all the items, skills, spells, boons/banes in
 * lists like the items are now"): only the lines with something in them, his XP on the first
 * line's right, a group's items being what each member carries.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import {
  dagger,
  makeHero,
  makeSkill,
  makeSpecial,
  makeVeteranHenchmenGroup,
  sword,
} from "@/test/warband-fixtures";

import type { WarbandHireling } from "../../types/warband-types";
import UnitCard from "./UnitCard";
import UnitLines from "./UnitLines";
import type { RosterUnit } from "./unit-view";

const renderCard = (entry: RosterUnit, open = false) =>
  renderWithQueryClient(
    <UnitCard
      entry={entry}
      campaign={null}
      warbandId={9}
      open={open}
      canEdit={false}
      onToggle={vi.fn()}
      onLoadout={vi.fn()}
      onEdit={vi.fn()}
      onRide={vi.fn()}
    />
  );

/** Each line as its caption and its names, in order. */
const lines = () =>
  Array.from(screen.getByRole("article").querySelectorAll("p"), (line) => [
    line.firstElementChild?.textContent,
    line.lastChild?.textContent,
  ]);

const wizard = makeHero({
  id: 5,
  name: "Konrad Adler",
  xp: 2,
  items: [sword, dagger],
  skills: [makeSkill({ id: 1, name: "Strike to Injure" }), makeSkill({ id: 2, name: "Resilient" })],
  spells: [{ id: 3, name: "The Fires of U'Zhul" }],
  specials: [
    makeSpecial({ id: 4, name: "Hatred" }),
    makeSpecial({ id: 5, name: "Old Battle Wound" }),
  ],
});

describe("A closed card's lines", () => {
  it("list a hero's items, skills, spells and specials, his XP on the first", () => {
    renderCard({ kind: "hero", unit: wizard });

    expect(lines()).toEqual([
      ["Items", "Sword, Dagger"],
      ["Skills", "Strike to Injure, Resilient"],
      ["Spells", "The Fires of U'Zhul"],
      ["Specials", "Hatred, Old Battle Wound"],
    ]);
    const first = screen.getByText("Items").closest("p")?.parentElement;
    expect(first).toHaveTextContent(/XP 2 \/ \d+$/);
    expect(screen.getAllByText(/^XP /)).toHaveLength(1);
  });

  // William, 25 Nov 2026: the line of icons takes each kind's colour, as its boxes do
  it("colour each line's icon in its kind's colour", () => {
    renderCard({ kind: "hero", unit: wizard });

    const icon = (label: string) => screen.getByText(label).parentElement?.querySelector("svg");
    expect(icon("Items")).toHaveClass("text-kind-item");
    expect(icon("Skills")).toHaveClass("text-kind-skill");
    expect(icon("Spells")).toHaveClass("text-kind-spell");
    expect(icon("Specials")).toHaveClass("text-kind-special");
  });

  it("leave out a kind he has none of", () => {
    renderCard({ kind: "hero", unit: { ...wizard, skills: [], spells: [] } });

    expect(lines().map(([label]) => label)).toEqual(["Items", "Specials"]);
  });

  // William, 8 Nov 2026: "can remove the loadout line on henchmen cards and dont need to write
  // 'Each carries' just say items"
  it("show a group's loadout as its items, without the loadout's cost", () => {
    renderCard({ kind: "henchmen_group", unit: makeVeteranHenchmenGroup() });

    expect(lines()).toEqual([
      ["Items", "Club ×3, Dagger ×3"],
      ["Skills", "Resilient"],
      ["Specials", "Animosity"],
    ]);
    expect(screen.queryByText(/Each carries/)).toBeNull();
    expect(screen.queryByText(/^Loadout /)).toBeNull();
    expect(screen.getByText("Items").closest("p")?.parentElement).toHaveTextContent(/XP 4 \/ 5$/);
  });

  it("list a hired sword's the same way", () => {
    const grukk = { ...wizard, id: 3, name: "Grukk", spells: [] } as WarbandHireling;
    renderCard({ kind: "hireling", unit: grukk });

    expect(lines().map(([label]) => label)).toEqual(["Items", "Skills", "Specials"]);
  });

  // the audit of 7 Dec 2026: an ogre's two swords read "Sword, Sword"; the printed roster counts them
  it("count two of one item once", () => {
    const grukk = { ...wizard, id: 3, name: "Grukk", items: [sword, { ...sword, id: 99 }, dagger] };
    renderCard({ kind: "hireling", unit: grukk as WarbandHireling });

    expect(lines()[0]).toEqual(["Items", "Sword ×2, Dagger"]);
  });

  it("keep his XP when he has nothing to list", () => {
    renderCard({ kind: "hero", unit: makeHero({ xp: 1 }) });

    expect(lines()).toEqual([]);
    expect(screen.getByText(/^XP 1/)).toBeInTheDocument();
  });

  // William, 8 Nov 2026: "instead of saying items, skills etc for their row titles, lets just use
  // the icons we have for them"
  it("caption each line with its kind's icon, the name kept for screen readers and on hover", () => {
    renderCard({ kind: "hero", unit: wizard });

    const captions = Array.from(screen.getByRole("article").querySelectorAll("p > span[title]"));
    expect(captions.map((caption) => caption.getAttribute("title"))).toEqual([
      "Items",
      "Skills",
      "Spells",
      "Specials",
    ]);
    for (const caption of captions) {
      expect(caption.querySelector("svg")).not.toBeNull();
      expect(caption.querySelector(".sr-only")).toHaveTextContent(caption.getAttribute("title")!);
    }
  });

  it("aren't on an open card", () => {
    renderCard({ kind: "hero", unit: wizard }, true);

    expect(screen.queryByText("Specials", { selector: "p span" })).toBeNull();
  });
});

// William, 11 Dec 2026: "put it under the xp line, bottom right corner in more of a button box";
// 26 Dec 2026: "each one is different ... should have more space between the medals and xp"
describe("A closed card's corner", () => {
  const corner = <button type="button">Accolades: Massacre</button>;
  const drawn = (entry: RosterUnit) =>
    renderWithQueryClient(
      <UnitLines entry={entry} itemName={(item) => item.name} xpText="XP 26" corner={corner} />
    );
  const pinned = () =>
    screen.getByRole("button", { name: "Accolades: Massacre" }).closest("[data-medal]");

  it("is pinned to the card's bottom right, out of every line, and the last line leaves it room", () => {
    drawn({
      kind: "hero",
      unit: makeHero({ items: [sword], skills: [makeSkill({ name: "Step Aside" })] }),
    });
    expect(pinned()).toHaveClass("absolute", "bottom-1.5", "right-1.5");
    expect(pinned()).not.toHaveTextContent("Step Aside");
    const rows = screen.getByText("Step Aside").closest("div")!;
    expect(rows.querySelector('[aria-hidden="true"].w-\\[25px\\]')).not.toBeNull();
    expect(screen.getByText("XP 26").closest("div")!.querySelector(".w-\\[25px\\]")).toBeNull();
  });

  it.each([
    ["one line", makeHero({ items: [sword], skills: [] })],
    ["two lines", makeHero({ items: [sword], skills: [makeSkill({ name: "Step Aside" })] })],
    ["nothing to list", makeHero({ items: [], skills: [] })],
  ])("keeps his XP at the right edge, the medal under it, with %s", (_, unit) => {
    drawn({ kind: "hero", unit });
    const xp = screen.getByText("XP 26");
    expect(xp).toHaveClass("ml-auto");
    expect(xp.parentElement!.querySelector(".w-\\[25px\\]")).toBeNull();
    // tall enough for the XP, a gap and the medal's box, only while he has a medal
    expect(pinned()!.parentElement).toHaveClass("has-[[data-medal]:not(:empty)]:min-h-[58px]");
  });
});
