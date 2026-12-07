import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { capitalDice } from "@/lib/dice";

import { LOG_FORMATTERS } from ".";

import type { WarbandLog } from "../../types/warband-types";

const log = (feature: string, entryType: string, payload: Record<string, unknown>): WarbandLog => ({
  id: 1,
  warband_id: 9,
  parent_id: null,
  feature,
  entry_type: entryType,
  payload,
  created_at: "2026-10-01T10:00:00Z",
});

/** The text a log entry renders. */
const textOf = (entry: WarbandLog) => {
  const formatter = LOG_FORMATTERS[`${entry.feature}:${entry.entry_type}`];
  const { container } = render(<p>{formatter(entry)}</p>);
  return container.textContent;
};

describe("log formatters, by feature", () => {
  // William, 7 Dec 2026: "we should allow negative gold here"
  it("words a sum lost in the finds as it words gold found", () => {
    expect(textOf(log("battle", "finds", { gold_crowns: -20, items: [] }))).toContain("-20 gc");
  });

  it("say what pass 3's battle entries record: no winner, kept stats, lost items, warnings", () => {
    expect(
      textOf(log("battle", "complete", { result: "no_winner", with: [], against: ["Rats"] }))
    ).toBe("The battle against Rats ended with no winner.");
    expect(
      textOf(
        log("personnel", "stats_kept", {
          unit_name: "Captain Wolf",
          changes: {
            weapon_skill: { before: 4, after: 5 },
            armour_save: { before: null, after: "4+" },
          },
        })
      )
    ).toBe("Captain Wolf kept the battle's stat changes: WS 4 → 5, AS - → 4+.");
    expect(
      textOf(
        log("battle", "items_lost", {
          units: [
            { unit_name: "Rolf", items: ["Sword", "Shield"] },
            { unit_name: "Youngblood A", items: ["Club"] },
          ],
        })
      )
    ).toBe("Lost with the dead: Rolf (Sword, Shield); Youngblood A (Club).");
    expect(
      textOf(
        log("battle", "mounts_lost", {
          mounts: [
            { unit_name: "Aldric", mount: "Warhorse", roll: 2 },
            { unit_name: "Outrider", mount: "Horse", roll: null },
          ],
        })
      )
    ).toBe("Mounts lost after the battle: Aldric's Warhorse (rolled 2); Outrider's Horse.");
    expect(
      textOf(
        log("battle", "warnings", {
          warnings: [{ code: "unusual_xp", message: "Captain Wolf earned 14 XP in one battle." }],
        })
      )
    ).toBe("Went ahead despite: Captain Wolf earned 14 XP in one battle.");
    expect(
      textOf(
        log("battle", "exploration", {
          dice: [3, 4],
          amount: 2,
          resource: "Treasure",
          rerolls: [[1, 2]],
        })
      )
    ).toBe("Exploration rolls: 3, 4, finding 2 Treasure (rolled again once).");
    // the places the multiples found, kept with the draft and logged by the server
    expect(
      textOf(
        log("battle", "exploration", {
          dice: [3, 3, 3, 1, 1],
          amount: 2,
          resource: "Treasure",
          places: ["Prisoners", "Well"],
        })
      )
    ).toBe("Exploration rolls: 3, 3, 3, 1, 1, finding 2 Treasure. Places: Prisoners, Well.");
    expect(
      textOf(
        log("personnel", "serious_injury", {
          unit_name: "Rolf",
          roll_type: "d66",
          rolls: [3, 4],
          result_code: "34",
          result_label: "Arm Wound",
          apply_by_hand: true,
        })
      )
    ).toContain("(apply by hand)");
    expect(
      textOf(
        log("personnel", "serious_injury", {
          unit_name: "Rolf",
          roll_type: "d100",
          rolls: [100],
          result_code: "100",
          result_label: "Mutation",
          mutation: { rolls: [4, 4], result_code: "44", name: "Mace Tail", special: "Spiked Tail" },
          applied: true,
        })
      )
    ).toContain("= 100: Mutationthen D66 44: Mace Tail (Spiked Tail)(applied)");
  });

  // William, 1 Dec 2026: Robbed and Madness are applied by the app
  it("read Robbed's loss in the server's words, and Madness's follow-up", () => {
    const message = "Ana was robbed: lost Sword and Helmet.";
    expect(textOf(log("items", "robbed", { message }))).toBe(message);
    const madness = { rolls: [5], result_code: "5", special: "Frenzy" };
    const rolled = { unit_name: "Ana", roll_type: "d66", rolls: [2, 4], result_code: "24" };
    expect(
      textOf(log("personnel", "serious_injury", { ...rolled, result_label: "Madness", madness }))
    ).toContain("then D6 5: Frenzy");
  });

  it("show a changed result in the server's words", () => {
    const message = "Anna changed the result of Battle 3: won (was lost).";
    expect(textOf(log("battle", "result_changed", { result: "won", message }))).toBe(message);
  });

  it("cover every entry that has its own formatter", () => {
    expect(Object.keys(LOG_FORMATTERS).sort()).toEqual(
      [
        "advance:hero",
        "advance:henchmen",
        "advance:hireling",
        "trading_action:rarity roll",
        "trading_action:custom_dice_roll",
        "dice_roll:dice_roll",
        "location:visit",
        "encampment:taken",
        "encampment:lost",
        "encampment:razed",
        "encampment:given_up",
        "map:taken",
        "map:lost",
        "map:given_up",
        "personnel:serious_injury",
        "personnel:stats_kept",
        "personnel:new_hireling",
        "personnel:remove_hireling",
        "personnel:unit_missing",
        "personnel:unit_returns",
        "battle:complete",
        "battle:result_changed",
        "battle:exploration",
        "battle:finds",
        "battle:items_lost",
        "battle:mounts_lost",
        "battle:warnings",
        "loadout:hero_item",
        "loadout:henchmen_item",
        "loadout:stash_item",
        "loadout:hireling_item",
        "items:sold",
        "resources:sold",
        "items:moved",
        "items:discarded",
        "items:robbed",
        "trade:completed",
      ].sort()
    );
  });

  it("name a missing hero or hired sword by kind in a level-up", () => {
    const advance = { advance: { id: "ws", label: "+1 WS" } };
    expect(textOf(log("advance", "hero", advance))).toBe(
      "Unknown Hero levelled up and gained a +1 WS"
    );
    expect(textOf(log("advance", "hireling", advance))).toBe(
      "Unknown Hired Sword levelled up and gained a +1 WS"
    );
    expect(textOf(log("advance", "henchmen", { group: "Knives", advance: "+1 BS" }))).toBe(
      "Knives levelled up and gained +1 BS"
    );
  });

  // William, 1 Dec 2026: one line per promotion, in the server's words
  it("read a lad's got talent as the server's one line", () => {
    const promoted = {
      group: "Sharpshooters",
      advance: { id: "LGT", label: "Lad's Got Talent" },
      lads_got_talent: true,
      message: "Jorg of Sharpshooters has got talent and joins the heroes.",
    };
    expect(textOf(log("advance", "henchmen", promoted))).toBe(
      "Jorg of Sharpshooters has got talent and joins the heroes."
    );
  });

  it("read the dice roller's and a custom trading roll's entries alike", () => {
    const roll = { warband: "Wolves", dice: "d6", rolls: [3, 4], reason: "Wyrdstone" };
    const expected = "Wolves rolled 3, 4 (D6) = 7 (Wyrdstone)";
    expect(textOf(log("dice_roll", "dice_roll", roll))).toBe(expected);
    expect(textOf(log("trading_action", "custom_dice_roll", roll))).toBe(expected);
  });

  it("say who took, lost, razed or gave up an encampment, in the server's words", () => {
    const line = { encampment: "Tavern", message: "Took Tavern from Rats" };
    expect(textOf(log("encampment", "taken", line))).toBe("Took Tavern from Rats");
    expect(textOf(log("encampment", "razed", { encampment: "Tavern" }))).toBe("Tavern");
  });

  it("say who took, lost or gave up a map district, in the server's words", () => {
    const line = { district: "Middle Bridge", message: "Lost Middle Bridge to Monks" };
    expect(textOf(log("map", "lost", line))).toBe("Lost Middle Bridge to Monks");
    expect(textOf(log("map", "given_up", { district: "The Pit" }))).toBe("The Pit");
  });

  it("say which heroes visited a location", () => {
    const visit = {
      location: "the Bog",
      heroes: ["Aldric", "Bruno", "Carl"],
      trading_action: true,
    };
    expect(textOf(log("location", "visit", visit))).toBe("Aldric, Bruno and Carl visited the Bog");
    expect(textOf(log("location", "visit", { location: "the Pit", heroes: ["Ana"] }))).toBe(
      "Ana visited the Pit"
    );
  });

  it("say who joined or left, and how a battle went", () => {
    expect(textOf(log("personnel", "new_hireling", { name: "Hal" }))).toBe(
      "Hired Hal the Hired Sword"
    );
    expect(textOf(log("personnel", "remove_hireling", {}))).toBe(
      "Dismissed Unknown the Hired Sword"
    );
    expect(textOf(log("battle", "complete", { result: "lost", against: ["Rats"] }))).toBe(
      "Lost the battle against Rats."
    );
  });

  it('name a hire that kept its type as its name once (step 2 browser check: "Hired Old Prospector the Old Prospector")', () => {
    const prospector = { name: "Old Prospector", type: "Old Prospector" };
    expect(textOf(log("personnel", "new_hireling", prospector))).toBe("Hired Old Prospector");
    expect(textOf(log("personnel", "remove_hireling", prospector))).toBe(
      "Dismissed Old Prospector"
    );
    expect(textOf(log("personnel", "new_hireling", { name: "Grukk", type: "Ogre" }))).toBe(
      "Hired Grukk the Ogre"
    );
  });

  it("say who misses games and why, and who returns", () => {
    const wounded = { name: "Pieter Kalb", games: 2, reason: "Deep wound" };
    expect(textOf(log("personnel", "unit_missing", wounded))).toBe(
      "Pieter Kalb misses 2 games: Deep wound"
    );
    expect(textOf(log("personnel", "unit_missing", { name: "Swords", games: 1, reason: "" }))).toBe(
      "Swords misses 1 game"
    );
    expect(textOf(log("personnel", "unit_returns", { name: "Pieter Kalb" }))).toBe(
      "Pieter Kalb returns"
    );
    expect(textOf(log("personnel", "unit_returns", {}))).toBe("Unknown unit returns");
  });

  it("read the server's entries for item sales, moves and discards", () => {
    const sale = { item: "Sword", quantity: 2, price: 10, source_type: "stash", source_name: null };
    expect(textOf(log("items", "sold", sale))).toBe("Sold Sword x 2 from the stash(10 gc)");
    expect(
      textOf(
        log("items", "sold", { ...sale, quantity: 1, source_type: "hero", source_name: "Aldric" })
      )
    ).toBe("Sold Sword from Aldric(10 gc)");
    expect(
      textOf(log("resources", "sold", { resource: "Wyrdstone", quantity: 3, price: 65 }))
    ).toBe("Sold 3 Wyrdstone for 65 gc");
    const move = {
      item: "Rope",
      quantity: 1,
      source_type: "stash",
      source_name: null,
      target_type: "henchmen_group",
      target_name: null,
    };
    expect(textOf(log("items", "moved", move))).toBe(
      "Moved Rope from the stash to a henchmen group"
    );
    expect(textOf(log("items", "discarded", { item: "Rope", quantity: 3 }))).toBe(
      "Discarded Rope x 3"
    );
  });

  it("say what a completed trade sent and received", () => {
    const trade = {
      partner: "Rats",
      sent: { gold: 30, items: [{ item: "Sword", quantity: 2 }] },
      received: { gold: 0, items: [] },
    };
    expect(textOf(log("trade", "completed", trade))).toBe(
      "Traded with Rats: sent 30 gc, Sword x 2; received nothing"
    );
  });

  it("write a level-up's and a roll's dice in capitals, however they were stored (William: 'capitalise')", () => {
    const stored = {
      hero: "Aldric",
      advance: { id: "S", label: "+1 Strength" },
      roll1: { dice: "2d6", result: { total: 6 } },
      roll2: { dice: "1d6", result: { total: 2 } },
    };
    expect(textOf(log("advance", "hero", stored))).toBe(
      "Aldric levelled up with a roll of 6 (2D6), followed by a 2 (D6) and gained a +1 Strength"
    );
    const group = {
      group: "Marksmen",
      advance: "+1 BS",
      roll1: { dice: "2d6", result: { total: 9 } },
    };
    expect(textOf(log("advance", "henchmen", group))).toBe(
      "Marksmen levelled up with a roll of 9 (2D6) and gained +1 BS"
    );
    const roll = { warband: "Reiklanders", dice: "1d6", rolls: [3], total: 3 };
    expect(textOf(log("dice_roll", "dice_roll", roll))).toContain("rolled 3 (D6)");
  });
});

describe("capitalDice", () => {
  it("writes each die in capitals, a single die without its 1, and leaves other words alone", () => {
    expect(capitalDice("rolled 2d6, then 1d6 and a d66 (D3)")).toBe(
      "rolled 2D6, then D6 and a D66 (D3)"
    );
    expect(capitalDice("Dead, d6_1, 3d4f, Sword")).toBe("Dead, d6_1, 3d4f, Sword");
  });
});
