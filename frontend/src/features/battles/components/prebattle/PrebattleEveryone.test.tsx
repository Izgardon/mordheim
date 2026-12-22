/** Everyone in the pre-battle: a pick is saved with Ready, so nobody reads "0 units" before it. */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PrebattlePage } from "@/features/battles/hooks/usePrebattlePage";

import PrebattleEveryone from "./PrebattleEveryone";

const player = (id: number, label: string, warband: string, keys: string[] = []) => ({
  id,
  status: keys.length ? "ready" : "joined_prebattle",
  selected_unit_keys_json: keys,
  user: { id, label },
  warband: { id, name: warband },
});

const show = (theirs: string[], picked?: number) => {
  const me = player(1, "Cap", "The Black Eagles");
  const participants = [me, player(2, "Snikch", "The Gnawing Shadow", theirs)];
  const page = {
    battle: { battleState: { battle: { status: "prebattle" }, participants } },
    selection: {
      currentParticipant: me,
      selectedParticipant: me,
      setSelectedParticipantUserId: vi.fn(),
    },
    ratings: { statusRatingByUserId: { 1: 153 } },
  } as unknown as PrebattlePage;
  render(<PrebattleEveryone page={page} picked={picked} />);
};

describe("PrebattleEveryone", () => {
  it("counts your own ticks, and leaves out a player who hasn't readied up", () => {
    show([], 10);
    expect(screen.getByRole("button", { name: /Black Eagles/ })).toHaveTextContent(
      "You · rating 153 · 10 units"
    );
    expect(screen.getByRole("button", { name: /Gnawing Shadow/ })).not.toHaveTextContent(/unit/);
  });

  it("counts his units once he is ready", () => {
    show(["hero:7"]);
    expect(screen.getByRole("button", { name: /Gnawing Shadow/ })).toHaveTextContent(
      "Snikch · 1 unit"
    );
  });
});
