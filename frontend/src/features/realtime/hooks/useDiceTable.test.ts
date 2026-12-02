import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { showRoll } from "@/lib/dice-3d";
import { setDice3dEnabled } from "@/lib/dice-3d/settings";
import { diceRolledOf } from "@/lib/realtime/channels";

import { showOthersRoll } from "./useDiceTable";

vi.mock("sonner", () => ({ toast: vi.fn() }));

const event = {
  warband_id: 7,
  warband: "Rats",
  player: "Anna",
  dice: "2d6",
  rolls: [3, 5],
  total: 8,
  reason: "Rout test",
  dice_color: "#6b0f1a",
};

afterEach(() => {
  vi.mocked(showRoll).mockClear();
  vi.mocked(toast).mockClear();
  setDice3dEnabled(true);
  window.localStorage.clear();
  document.body.replaceChildren();
});

describe("another player's roll", () => {
  // the dice read no result out (William, 2 Dec 2026), so the toast names his roll
  it("throws his dice in his warband's colour, and names his roll in a toast", () => {
    showOthersRoll(diceRolledOf(event)!);

    expect(showRoll).toHaveBeenCalledWith({ dice: "2D6", values: [3, 5], colour: "#6b0f1a" });
    expect(toast).toHaveBeenCalledWith("Anna · Rats rolled 2D6: 8", { description: "Rout test" });
  });

  it("comes as a toast with the numbers while dice are off on this device", () => {
    setDice3dEnabled(false);

    showOthersRoll(diceRolledOf(event)!);

    expect(showRoll).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith("Anna · Rats rolled 2D6: 8", { description: "Rout test" });
  });

  it("never throws dice over a field the reader is typing in", () => {
    const field = document.body.appendChild(document.createElement("input"));
    field.focus();

    showOthersRoll(diceRolledOf({ ...event, reason: "" })!);

    expect(showRoll).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith("Anna · Rats rolled 2D6: 8", {});
  });
});
