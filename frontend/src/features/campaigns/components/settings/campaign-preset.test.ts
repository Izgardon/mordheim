import { describe, expect, it } from "vitest";

import type { CampaignPreset } from "../../types/campaign-types";
import {
  CREATE_DEFAULTS,
  createDepartures,
  defaultPreset,
  presetValues,
  setsLine,
} from "./campaign-preset";

const preset = (changes: Partial<CampaignPreset> = {}): CampaignPreset => ({
  id: 2,
  slug: "mutiny-in-marienburg",
  name: "Mutiny in Marienburg",
  sort_order: 12,
  setting_ids: [9],
  setting_names: ["Mutiny in Marienburg"],
  sets: [
    {
      field: "enable_locations",
      label: "Trade locations",
      value: true,
      text: "on",
      departure: "Mutiny in Marienburg sets Trade locations: on.",
    },
    {
      field: "max_heroes",
      label: "Most heroes",
      value: 6,
      text: "6",
      departure: "Mutiny in Marienburg sets Most heroes: 6.",
    },
  ],
  rule_count: 18,
  chart_count: 0,
  location_count: 0,
  encampment_count: 0,
  ...changes,
});

const mordheim = preset({ id: 1, slug: "mordheim", name: "Mordheim", sets: [], rule_count: 0 });

describe("the campaign preset helpers", () => {
  it("starts a new campaign on Mordheim, else on the first the server lists", () => {
    expect(defaultPreset([preset(), mordheim])?.slug).toBe("mordheim");
    expect(defaultPreset([preset()])?.slug).toBe("mutiny-in-marienburg");
    expect(defaultPreset([])).toBeUndefined();
  });

  it("says what a preset sets on one line, and nothing for one that dictates nothing", () => {
    expect(setsLine(preset().sets)).toBe("Trade locations on · Most heroes 6");
    expect(setsLine(mordheim.sets)).toBe("");
  });

  it("reads what a preset sets of the creation form, leaving out what it says nothing about", () => {
    expect(presetValues(preset())).toEqual({ enable_locations: true, max_heroes: 6 });
    expect(presetValues(mordheim)).toEqual({});
  });

  it("warns, in the server's words, for a setting the player has departed from", () => {
    const fields = ["enable_locations", "max_heroes"] as const;
    expect(createDepartures(preset(), CREATE_DEFAULTS, fields)).toEqual([
      "Mutiny in Marienburg sets Trade locations: on.",
    ]);
    expect(
      createDepartures(
        preset(),
        { ...CREATE_DEFAULTS, enable_locations: true, max_heroes: 5 },
        fields
      )
    ).toEqual(["Mutiny in Marienburg sets Most heroes: 6."]);
    expect(createDepartures(preset(), CREATE_DEFAULTS, ["max_heroes"])).toEqual([]);
  });

  it("reads a main resource case-blind, so Treasure set as treasure is no departure", () => {
    const treasure = preset({
      sets: [
        {
          field: "main_resource",
          label: "Main resource",
          value: "Treasure",
          text: "Treasure",
          departure: "Mutiny in Marienburg sets Main resource: Treasure.",
        },
      ],
    });
    const values = { ...CREATE_DEFAULTS, main_resource: "treasure " };
    expect(createDepartures(treasure, values, ["main_resource"])).toEqual([]);
  });
});
