import { Switch } from "@/components/ui/switch";

import { usePresetLocks } from "../../api/preset-queries";
import { useCampaignSave } from "../../hooks/settings/useCampaignSave";
import type { CampaignSummary } from "../../types/campaign-types";
import { CAMPAIGN_TYPES } from "./campaign-type";
import CampaignTypeText from "./CampaignTypeText";
import PlotsSection from "./PlotsSection";
import PresetNote, { presetDim } from "./PresetNote";
import { FormError, SettingsCard } from "./settings-ui";

/**
 * Settings → Campaign type (the owner): campaign points and the campaign map, kept apart from the
 * other features because they decide how the campaign is won (William, 10 Dec 2026), each saving as
 * it flips, the plots under campaign points while it is on, then what the two mean. One the preset sets is
 * greyed and still operable, and warns once departed from.
 */
export default function CampaignTypeCard({ campaign }: { campaign: CampaignSummary }) {
  const { saving, error, save } = useCampaignSave(campaign.id, "Couldn't save that.");
  const locks = usePresetLocks(campaign.id);
  return (
    <SettingsCard title="Campaign type">
      <div className="flex flex-col gap-4">
        {CAMPAIGN_TYPES.map((type) => {
          const on = Boolean(campaign[type.key]);
          // the plots belong to campaign points, so they sit under its switch (William, 29 Dec 2026)
          const plots = type.key === "enable_campaign_points" && on;
          return (
            <div
              key={type.key}
              className="flex flex-col gap-4 border-t border-line pt-4 first:border-t-0 first:pt-0"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-bold text-head">{type.label}</span>
                  <PresetNote locks={locks} field={type.key} />
                </div>
                <Switch
                  checked={on}
                  aria-label={type.label}
                  disabled={saving}
                  className={presetDim(locks, type.key)}
                  onCheckedChange={(next) => void save({ [type.key]: next })}
                >
                  {on ? "On" : "Off"}
                </Switch>
              </div>
              {plots ? <PlotsSection campaign={campaign} /> : null}
            </div>
          );
        })}
        <CampaignTypeText on={campaign} />
        <FormError message={error} />
      </div>
    </SettingsCard>
  );
}
