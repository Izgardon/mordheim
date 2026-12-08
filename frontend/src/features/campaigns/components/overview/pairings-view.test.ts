import { describe, expect, it } from "vitest";

import type { Pairings, PairingWarband } from "../../api/pairings";
import { anyoneInvitable, gameWarbands, isYours, pickGame } from "./pairings-view";

const warband = (id: number, fields: Partial<PairingWarband> = {}): PairingWarband => ({
  warband_id: id,
  user_id: id * 10,
  player: `P${id}`,
  warband: `W${id}`,
  type_name: "Skaven",
  rating: 100,
  games: 1,
  ready: true,
  can_invite: true,
  lines: [],
  ...fields,
});

const PAIRINGS: Pairings = {
  you: 1,
  warbands: [
    warband(1, { player: "You" }),
    warband(2),
    warband(3, {
      ready: false,
      can_invite: false,
      lines: ["Behind by 1 game", "Fighting in Battle 7: can't be invited"],
    }),
    warband(4, { ready: false, lines: ["In Battle 6"] }),
  ],
  yours: [],
  round: [],
};

describe("pickGame", () => {
  it("invites every opponent, someone not ready too", () => {
    expect(pickGame(PAIRINGS, { warband_ids: [1, 2, 4], lines: [] })).toEqual({
      invite: [20, 40],
      refused: [],
    });
  });

  it("leaves out someone fighting a battle, in the server's words", () => {
    expect(pickGame(PAIRINGS, { warband_ids: [1, 3, 2], lines: [] })).toEqual({
      invite: [20],
      refused: ["P3 · Fighting in Battle 7: can't be invited"],
    });
  });
});

describe("anyoneInvitable", () => {
  it("is false only when every opponent is fighting a battle", () => {
    expect(anyoneInvitable(PAIRINGS, { warband_ids: [1, 3], lines: [] })).toBe(false);
    expect(anyoneInvitable(PAIRINGS, { warband_ids: [1, 3, 2], lines: [] })).toBe(true);
  });
});

describe("a game's warbands", () => {
  it("keeps the server's order and says whether it is yours", () => {
    const game = { warband_ids: [4, 2], lines: [] };
    expect(gameWarbands(PAIRINGS, game).map((entry) => entry.player)).toEqual(["P4", "P2"]);
    expect(isYours(PAIRINGS, game)).toBe(false);
    expect(isYours(PAIRINGS, { warband_ids: [1, 2], lines: [] })).toBe(true);
    expect(isYours({ ...PAIRINGS, you: null }, { warband_ids: [1, 2], lines: [] })).toBe(false);
  });
});
