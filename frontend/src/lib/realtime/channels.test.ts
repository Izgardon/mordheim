import { describe, expect, it } from "vitest";

import { diceRolledOf } from "./channels";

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

describe("diceRolledOf", () => {
  it("reads only an event that holds a roll", () => {
    expect(diceRolledOf(event)?.dice_color).toBe("#6b0f1a");
    expect(diceRolledOf({ ...event, dice_color: null })?.dice_color).toBeNull();
    expect(diceRolledOf({ ...event, rolls: ["3"] })).toBeNull();
    expect(diceRolledOf({ ...event, total: 8.5 })).toBeNull();
    expect(diceRolledOf({ ...event, warband_id: "7" })).toBeNull();
    expect(diceRolledOf("dice")).toBeNull();
  });
});
