/**
 * The rout test prompt (William, 4 Dec 2026: "at the start of a new game round if at that
 * threshold we show a removable prompt to roll it"): shown at the threshold, rolled or typed
 * against the best standing hero's Leadership, and gone for the round once dismissed.
 */
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import type { BattleUnitView, WarbandSide } from "./battle-units";
import RoutTest from "./RoutTest";

const side = (out: number) =>
  ({ kind: "warband", out, total: 12, routAt: 3, mine: true }) as WarbandSide;
const heroes = [
  { unit: { displayName: "Kurt" }, status: "standing", stats: { leadership: 8 } },
] as unknown as BattleUnitView[];
const show = (out: number, round = 3, onEndBattle?: () => void) =>
  render(
    <RoutTest
      battleId={5}
      side={side(out)}
      heroes={heroes}
      round={round}
      canAct
      onEndBattle={onEndBattle}
    />
  );

describe("the rout test prompt", () => {
  beforeEach(() => sessionStorage.clear());

  it("stays away under the threshold", () => {
    show(2);
    expect(screen.queryByRole("region", { name: "Rout test" })).toBeNull();
  });

  it("takes a typed 2D6 against the Leadership and says when it held", async () => {
    const user = setupUser();
    show(3);
    expect(screen.getByText("3 of 12 out of action.")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Leadership" })).toHaveValue(8);

    const boxes = screen.getAllByRole("textbox");
    await user.type(boxes[0], "4");
    await user.type(boxes[1], "4");
    expect(screen.getByText("8: passed.")).toBeInTheDocument();
  });

  // William, 11 Dec 2026: "get rid of the contents of the rout box and show a line saying 'Rolled
  // X against leadership Y' then have the end battle button underneath"
  it("once failed, says what was rolled and offers End battle in place of the test", async () => {
    const user = setupUser();
    const onEndBattle = vi.fn();
    show(3, 3, onEndBattle);

    const boxes = screen.getAllByRole("textbox");
    await user.type(boxes[0], "5");
    await user.type(boxes[1], "4");

    const box = screen.getByRole("region", { name: "Rout test" });
    expect(box).toHaveTextContent("Rolled 9 against leadership 8");
    expect(screen.queryByText("3 of 12 out of action.")).toBeNull();
    expect(screen.queryByRole("spinbutton", { name: "Leadership" })).toBeNull();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "End battle" }));
    expect(onEndBattle).toHaveBeenCalledTimes(1);
  });

  it("offers no End battle to a player who can't end his battle", async () => {
    const user = setupUser();
    show(3);
    const boxes = screen.getAllByRole("textbox");
    await user.type(boxes[0], "6");
    await user.type(boxes[1], "6");
    expect(screen.getByText("Rolled 12 against leadership 8")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "End battle" })).toBeNull();
  });

  it("goes for the round once dismissed, and comes back the next", async () => {
    const user = setupUser();
    const { unmount } = show(3);
    await user.click(screen.getByRole("button", { name: "Dismiss the rout test" }));
    expect(screen.queryByRole("region", { name: "Rout test" })).toBeNull();
    unmount();

    show(3);
    expect(screen.queryByRole("region", { name: "Rout test" })).toBeNull();
    show(3, 4);
    expect(screen.getByRole("region", { name: "Rout test" })).toBeInTheDocument();
  });
});
