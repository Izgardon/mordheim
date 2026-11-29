/**
 * An open card's experience row: a hired sword's upkeep shows under his XP, unless he is sworn to a
 * blood pact, who is asked for none (William, 29 Nov 2026).
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { makeHero } from "@/test/warband-fixtures";

import type { WarbandHireling } from "../../types/warband-types";
import type { RosterUnit } from "./unit-view";
import UnitXp from "./UnitXp";

const hireling = (fields: Partial<WarbandHireling>): RosterUnit => ({
  kind: "hireling",
  unit: {
    ...makeHero({ id: 3, name: "Grukk" }),
    upkeep_fee: { kind: "gold", gold: 15 },
    ...fields,
  } as WarbandHireling,
});

const renderXp = (entry: RosterUnit) =>
  render(<UnitXp entry={entry} campaign={null} canEdit={false} onXp={vi.fn()} />);

describe("A hired sword's upkeep on his card", () => {
  it("shows for a hired sword", () => {
    renderXp(hireling({}));

    expect(screen.getByText("Upkeep")).toBeInTheDocument();
  });

  it("is gone while he is blood-pacted", () => {
    renderXp(hireling({ blood_pacted: true }));

    expect(screen.queryByText("Upkeep")).toBeNull();
  });
});
