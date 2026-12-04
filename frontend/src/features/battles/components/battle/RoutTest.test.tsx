/**
 * The rout test prompt (William, 4 Dec 2026: "at the start of a new game round if at that
 * threshold we show a removable prompt to roll it"): shown at the threshold, rolled or typed
 * against the best standing hero's Leadership, and gone for the round once dismissed.
 */
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { setupUser } from "@/test/user-event";

import type { BattleUnitView, WarbandSide } from "./battle-units";
import RoutTest from "./RoutTest";

const side = (out: number) =>
  ({ kind: "warband", out, total: 12, routAt: 3, mine: true }) as WarbandSide;
const heroes = [
  { unit: { displayName: "Kurt" }, status: "standing", stats: { leadership: 8 } },
] as unknown as BattleUnitView[];
const show = (out: number, round = 3) =>
  render(<RoutTest battleId={5} side={side(out)} heroes={heroes} round={round} canAct />);

describe("the rout test prompt", () => {
  beforeEach(() => sessionStorage.clear());

  it("stays away under the threshold", () => {
    show(2);
    expect(screen.queryByRole("region", { name: "Rout test" })).toBeNull();
  });

  it("takes a typed 2D6 against the Leadership and says whether it held", async () => {
    const user = setupUser();
    show(3);
    expect(screen.getByText("3 of 12 out of action.")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Leadership" })).toHaveValue(8);

    const boxes = screen.getAllByRole("textbox");
    await user.type(boxes[0], "5");
    await user.type(boxes[1], "4");
    expect(screen.getByText("9: failed. Your warband routs.")).toBeInTheDocument();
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
