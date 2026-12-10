import type { CampaignPreset, CampaignPresetSet } from "../../types/campaign-types";

/** The published campaign a new one starts on (William, 17 Nov 2026: "campaign preset is just mordheim"). */
export const DEFAULT_PRESET_SLUG = "mordheim";

/** The preset a new campaign starts on: Mordheim, else the first the server lists. */
export function defaultPreset(presets: CampaignPreset[] | undefined) {
  return (presets ?? []).find((preset) => preset.slug === DEFAULT_PRESET_SLUG) ?? presets?.[0];
}

/** What a preset dictates, on one line: "Trade locations on · Most heroes 6" ("" when it dictates nothing). */
export function setsLine(sets: CampaignPresetSet[]) {
  return sets.map((entry) => `${entry.label} ${entry.text}`).join(" · ");
}

/**
 * What the creation form sets (William, 10 Dec 2026: the campaign type, then More settings), by the
 * field a preset dictates it as, and what each starts on when the preset says nothing.
 */
export type CreateValues = {
  enable_campaign_points: boolean;
  enable_map: boolean;
  enable_blood_pacts: boolean;
  enable_encampments: boolean;
  enable_locations: boolean;
  max_heroes: number;
  hero_death_roll: "d66" | "d100";
  main_resource: string;
};
export type CreateField = keyof CreateValues;

export const CREATE_DEFAULTS: CreateValues = {
  enable_campaign_points: false,
  enable_map: false,
  enable_blood_pacts: false,
  enable_encampments: false,
  enable_locations: false,
  max_heroes: 6,
  hero_death_roll: "d66",
  main_resource: "Wyrdstone",
};

const isCreateField = (field: string): field is CreateField => field in CREATE_DEFAULTS;

/** What a preset dictates of the creation form's values (left out: it says nothing). */
export function presetValues(preset: CampaignPreset | undefined): Partial<CreateValues> {
  const values: Partial<Record<CreateField, unknown>> = {};
  for (const entry of preset?.sets ?? []) {
    if (!isCreateField(entry.field)) continue;
    const kind = typeof CREATE_DEFAULTS[entry.field];
    values[entry.field] =
      kind === "boolean"
        ? Boolean(entry.value)
        : kind === "number"
          ? Number(entry.value)
          : String(entry.value);
  }
  return values as Partial<CreateValues>;
}

const same = (a: unknown, b: unknown) =>
  typeof a === "string" && typeof b === "string"
    ? a.trim().toLowerCase() === b.trim().toLowerCase()
    : a === b;

/**
 * The server's warning for each of `fields` the form now disagrees with the preset about ("Mutiny
 * in Marienburg sets Trade locations: on."). Greyed but operable: departing warns, never blocks.
 */
export function createDepartures(
  preset: CampaignPreset | undefined,
  values: CreateValues,
  fields: readonly CreateField[]
) {
  const dictated = presetValues(preset);
  return (preset?.sets ?? [])
    .filter((entry) => {
      if (!isCreateField(entry.field) || !fields.includes(entry.field)) return false;
      return !same(dictated[entry.field], values[entry.field]);
    })
    .map((entry) => entry.departure);
}
