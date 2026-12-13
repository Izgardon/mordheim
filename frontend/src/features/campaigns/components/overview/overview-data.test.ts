import { describe, expect, it } from "vitest";

import type { CampaignBattleMoment, CampaignPlayer } from "../../types/campaign-types";
import { buildStandings, momentGroups, momentParts } from "./overview-data";

const moment = (fields: Partial<CampaignBattleMoment> = {}): CampaignBattleMoment => ({
  id: 1,
  kind: "hero_slayer",
  headline: "Hero Slayer",
  detail: "Kurt took Magister Halvard out of action.",
  round: 2,
  tag: "Turn 2",
  warband_id: 3,
  warband_name: "Grey Order",
  unit: { kind: "henchmen_group", id: 7, name: "Kurt" },
  ...fields,
});

describe("momentGroups", () => {
  it("groups the moments by their tag, in the server's order", () => {
    const moments = [
      moment({ id: 1, tag: "Turn 1" }),
      moment({ id: 2, tag: "Turn 2" }),
      moment({ id: 3, tag: "Turn 2" }),
      moment({ id: 4, tag: "Result", round: null, unit: null }),
    ];

    expect(momentGroups(moments).map((group) => [group.label, group.moments.length])).toEqual([
      ["Turn 1", 1],
      ["Turn 2", 2],
      ["Result", 1],
    ]);
    expect(momentGroups(undefined)).toEqual([]);
  });
});

describe("momentParts", () => {
  it("finds the unit's name in the detail, so the row can link it", () => {
    expect(momentParts(moment())).toEqual({
      before: "",
      name: "Kurt",
      after: " took Magister Halvard out of action.",
    });
    const lone = moment({ detail: "Aldric was the last of Reikland standing.", unit: null });
    expect(momentParts(lone)).toBeNull();
    const elsewhere = moment({ detail: "Somebody else did it." });
    expect(momentParts(elsewhere)).toBeNull();
  });
});

describe("buildStandings", () => {
  it("records won and lost, with no draws", () => {
    const [row] = buildStandings([player(1, { wins: 2, losses: 3 })]);

    expect(row.record).toBe("2–3");
  });

  const player = (id: number, warband: Partial<NonNullable<CampaignPlayer["warband"]>>) => ({
    id,
    name: `Player ${id}`,
    warband: { id, name: `Band ${id}`, type_name: "Reiklanders", wins: 0, losses: 0, ...warband },
  });

  it("carries a raised banner with its field's colour, and none for a warband without", () => {
    const [raised, bare] = buildStandings([
      player(1, {
        rating: 90,
        banner: "swallowtail",
        sigil: "wolf",
        sigil_color: "#d4a73c",
        dice_color: "#1f3a93",
      }),
      player(2, { rating: 80, banner: "", sigil: "", sigil_color: "", dice_color: "#2e8555" }),
    ]);

    expect(raised.banner).toEqual({
      shape: "swallowtail",
      sigil: "wolf",
      sigilColour: "#d4a73c",
      colour: "#1f3a93",
    });
    expect(bare.banner).toBeNull();
  });
});
