/**
 * The Hall of the Fallen shows each of the dead as his card stood when he died (William, 13 Dec
 * 2026: "the unit cards at their death, completely uneditable"), headed by how he died.
 */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import { makeHero, sword } from "@/test/warband-fixtures";
import { setupUser } from "@/test/user-event";

import type { FallenUnit } from "../../types/fallen-types";
import FallenCard from "./FallenCard";

const ALDRIC: FallenUnit = {
  key: "hero:1",
  kind: "hero",
  died_at: "2026-11-30T20:00:00+00:00",
  death: "Slain by Grukk (Ogre) of The Green Tide at Battle 7.",
  battle: { id: 31, number: 7 },
  battles_fought: 7,
  unit: makeHero({ name: "Aldric", dead: true, xp: 12, items: [sword], pending_spells: 1 }),
};

describe("a fallen unit's card", () => {
  it("says how he died over his card, which opens and offers nothing to change", async () => {
    const user = setupUser();
    renderWithQueryClient(<FallenCard fallen={ALDRIC} campaign={null} warbandId={9} />);

    const fallen = screen.getByRole("article", { name: "Aldric" });
    expect(fallen).toHaveTextContent("Slain by Grukk (Ogre) of The Green Tide at Battle 7.");
    expect(fallen).toHaveTextContent("7 battles fought");
    expect(within(fallen).getByText("Sword")).toBeInTheDocument();
    expect(within(fallen).queryByText(/to choose/i)).toBeNull();

    await user.click(within(fallen).getByRole("button", { name: /open|show|expand/i }));

    expect(within(fallen).queryByRole("button", { name: /edit/i })).toBeNull();
    expect(within(fallen).queryByRole("button", { name: /loadout|add item/i })).toBeNull();
    expect(within(fallen).queryByRole("button", { name: /xp/i })).toBeNull();
    expect(within(fallen).queryByRole("switch", { name: "Trading action" })).toBeNull();
  });
});
