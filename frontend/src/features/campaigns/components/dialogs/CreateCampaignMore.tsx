import { Chip } from "@components/chip";
import { Input } from "@components/input";
import { NumberInput } from "@components/number-input";
import { cn } from "@/lib/utils";

import type { CampaignPreset } from "../../types/campaign-types";
import {
  createDepartures,
  presetValues,
  type CreateField,
  type CreateValues,
} from "../settings/campaign-preset";
import { PRESET_DIM } from "../settings/PresetNote";
import SettingsDisclosure from "../settings/SettingsDisclosure";
import { Field } from "../settings/settings-ui";

const FEATURES = [
  { key: "enable_blood_pacts", label: "Blood pacts" },
  { key: "enable_encampments", label: "Encampments" },
  { key: "enable_locations", label: "Trade locations" },
] as const;

const FIELDS: CreateField[] = [
  ...FEATURES.map((feature) => feature.key),
  "max_heroes",
  "hero_death_roll",
  "main_resource",
];

/** "6 heroes · D66 death roll · Wyrdstone", what the folded settings hold now. */
function summary(values: CreateValues) {
  const on = FEATURES.filter((feature) => values[feature.key]).map((feature) => feature.label);
  return [
    ...on,
    `${values.max_heroes} ${values.max_heroes === 1 ? "hero" : "heroes"}`,
    `${values.hero_death_roll.toUpperCase()} death roll`,
    values.main_resource.trim() || "Wyrdstone",
  ].join(" · ");
}

/**
 * The creation form's smaller settings, folded (William, 10 Dec 2026): blood pacts, encampments
 * and trade locations, most heroes, the hero death roll and the main resource (Wyrdstone unless
 * the preset names another). What the preset sets is greyed, still operable, and warns once
 * departed from.
 */
export default function CreateCampaignMore({
  values,
  playing,
  onChange,
}: {
  values: CreateValues;
  playing: CampaignPreset | undefined;
  onChange: (changes: Partial<CreateValues>) => void;
}) {
  const dictated = presetValues(playing);
  const dim = (field: CreateField) => (field in dictated ? PRESET_DIM : undefined);
  const departures = createDepartures(playing, values, FIELDS);
  return (
    <div className="border-y border-line">
      <SettingsDisclosure title="More settings" summary={summary(values)} warnings={departures}>
        <div className="grid grid-cols-2 gap-2 min-[520px]:grid-cols-3">
          {FEATURES.map((feature) => (
            <Chip
              key={feature.key}
              pressed={values[feature.key]}
              onClick={() => onChange({ [feature.key]: !values[feature.key] })}
              className={cn("min-h-11 px-3 text-sm font-bold", dim(feature.key))}
            >
              {feature.label}
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Most heroes" htmlFor="campaign-max-heroes">
            <NumberInput
              id="campaign-max-heroes"
              min={0}
              max={30}
              value={String(values.max_heroes)}
              onChange={(event) => onChange({ max_heroes: Number(event.target.value) })}
              containerClassName={dim("max_heroes")}
            />
          </Field>
          <Field label="Hero death roll" htmlFor="campaign-death-roll">
            <select
              id="campaign-death-roll"
              value={values.hero_death_roll}
              onChange={(event) =>
                onChange({ hero_death_roll: event.target.value as CreateValues["hero_death_roll"] })
              }
              className={cn(
                "min-h-11 border border-strong bg-page px-2.5 text-sm text-ink",
                dim("hero_death_roll")
              )}
            >
              <option value="d66">D66</option>
              <option value="d100">D100</option>
            </select>
          </Field>
        </div>
        <Field label="Main resource" htmlFor="campaign-main-resource">
          <Input
            id="campaign-main-resource"
            value={values.main_resource}
            maxLength={120}
            onChange={(event) => onChange({ main_resource: event.target.value })}
            className={cn("h-11 text-base md:h-11", dim("main_resource"))}
          />
        </Field>
        {departures.map((warning) => (
          <p key={warning} className="m-0 text-[13px] text-accent-text">
            {warning}
          </p>
        ))}
      </SettingsDisclosure>
    </div>
  );
}
