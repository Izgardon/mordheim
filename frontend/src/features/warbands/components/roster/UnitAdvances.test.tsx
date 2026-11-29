/**
 * The advances on an open card (William, 29 Nov 2026: "only advances and only the advance they
 * took (strength, new skill etc), dont need the dice rolled or battle").
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";
import { makeHero, makeVeteranHenchmenGroup } from "@/test/warband-fixtures";

import UnitAdvances from "./UnitAdvances";
import type { RosterUnit } from "./unit-view";

describe("UnitAdvances", () => {
  it("lists what he took, in the order he took it", async () => {
    const user = setupUser();
    const advances = ["+1 Strength", "New skill: Step Aside", "+1 Wound"];
    renderWithQueryClient(
      <UnitAdvances entry={{ kind: "hero", unit: makeHero({ name: "Abbess", advances }) }} />
    );

    await user.click(screen.getByRole("button", { name: "Advances 3: the list" }));

    const list = screen.getByRole("list", { name: "Advances of Abbess" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(advances);
  });

  it("names a group's lad's got talent", async () => {
    const user = setupUser();
    const group = makeVeteranHenchmenGroup({ advances: ["+1 Initiative", "Lad's got talent"] });
    const entry: RosterUnit = { kind: "henchmen_group", unit: group };
    renderWithQueryClient(<UnitAdvances entry={entry} />);

    await user.click(screen.getByRole("button", { name: /^Advances 2/ }));

    expect(screen.getByText("Lad's got talent")).toBeInTheDocument();
  });

  it("is hidden when he has taken none", () => {
    renderWithQueryClient(
      <UnitAdvances entry={{ kind: "hero", unit: makeHero({ advances: [] }) }} />
    );

    expect(screen.queryByRole("button", { name: /^Advances/ })).toBeNull();
  });
});
