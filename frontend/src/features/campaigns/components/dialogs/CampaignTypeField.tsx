import { Chip } from "@components/chip";
import { cn } from "@/lib/utils";

import type { CampaignPreset } from "../../types/campaign-types";
import { createDepartures, presetValues, type CreateValues } from "../settings/campaign-preset";
import { CAMPAIGN_TYPES } from "../settings/campaign-type";
import CampaignTypeText from "../settings/CampaignTypeText";
import { PRESET_DIM } from "../settings/PresetNote";

const CAPTION = "text-[11px] font-bold uppercase tracking-[0.12em] text-brass";

/**
 * The campaign type on the creation form (William, 10 Dec 2026): campaign points, the campaign map,
 * either, both or neither, and what that means under them. One the preset sets is greyed and still
 * clickable, warned once departed from.
 */
export default function CampaignTypeField({
  values,
  playing,
  onChange,
}: {
  values: CreateValues;
  playing: CampaignPreset | undefined;
  onChange: (changes: Partial<CreateValues>) => void;
}) {
  const dictated = presetValues(playing);
  const keys = CAMPAIGN_TYPES.map((type) => type.key);
  return (
    <div className="flex flex-col gap-1.5">
      <span id="campaign-type-label" className={CAPTION}>
        Campaign type
      </span>
      <div role="group" aria-labelledby="campaign-type-label" className="grid grid-cols-2 gap-2">
        {CAMPAIGN_TYPES.map((type) => (
          <Chip
            key={type.key}
            pressed={values[type.key]}
            onClick={() => onChange({ [type.key]: !values[type.key] })}
            className={cn("min-h-11 px-3 text-sm font-bold", type.key in dictated && PRESET_DIM)}
          >
            {type.label}
          </Chip>
        ))}
      </div>
      <CampaignTypeText on={values} />
      {createDepartures(playing, values, keys).map((warning) => (
        <p key={warning} className="m-0 text-[13px] text-accent-text">
          {warning}
        </p>
      ))}
    </div>
  );
}
