import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { queryKeys } from "@/lib/query-keys";

import { useCampaignPreset, useCampaignPresets } from "../../api/preset-queries";
import type { CampaignPreset, CampaignSummary } from "../../types/campaign-types";
import { useCampaignSave } from "../../hooks/settings/useCampaignSave";
import { setsLine } from "./campaign-preset";
import PresetSets from "./PresetSets";
import { SettingRow, SettingsCard } from "./settings-ui";
import { SettingsRowsLoading } from "./SettingsSkeleton";

/** "55 rules, 14 charts and 9 encampments", leaving out whatever the preset has none of. */
function countWords(preset: CampaignPreset) {
  const counts: [number, string][] = [
    [preset.rule_count, "rule"],
    [preset.chart_count, "chart"],
    [preset.location_count, "location"],
    [preset.encampment_count, "encampment"],
  ];
  const parts = counts
    .filter(([count]) => count)
    .map(([count, word]) => `${count} ${count === 1 ? word : `${word}s`}`);
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
    : parts.join("");
}

/** What changing to this preset would set, and what it would swap, for the confirm dialog. */
function ChangeSummary({ preset }: { preset: CampaignPreset }) {
  const line = setsLine(preset.sets);
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-ink">{`Play ${preset.name}?`}</p>
      <p className="m-0 text-sm text-text2">
        {line ? `It sets ${line}.` : "It sets nothing: the settings stay as they are."}
      </p>
      {preset.setting_names.length ? (
        <p className="m-0 text-sm text-text2">
          {`It ticks ${preset.setting_names.join(", ")} in the content in play; nothing is unticked.`}
        </p>
      ) : null}
      {countWords(preset) ? (
        <p className="m-0 text-sm text-text2">
          {`Its ${countWords(preset)} are copied in, and the ones the campaign still holds unchanged from another published campaign are taken out. Anything you wrote or edited stays.`}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Settings → Preset (the owner): which published campaign this one plays, and what it sets. Changing
 * it re-applies what that campaign dictates, ticks the settings it guides towards, and swaps its
 * rules and charts in there and then (William, 20 Nov 2026): the dialog says so before it happens,
 * because taking rules out is lossy. Every control it sets stays operable, greyed, and warns when
 * the owner departs from it (`PresetNote`).
 */
export default function CampaignPresetCard({ campaign }: { campaign: CampaignSummary }) {
  const presets = useCampaignPresets();
  const state = useCampaignPreset(campaign.id);
  const queryClient = useQueryClient();
  const { saving, error, save } = useCampaignSave(campaign.id, "Couldn't save that.");
  const [changing, setChanging] = useState<CampaignPreset | null>(null);
  const rows = presets.data ?? [];
  const current = campaign.preset_id ?? null;

  const pick = (value: string) => {
    const preset = rows.find((row) => row.id === Number(value));
    if (!preset || preset.id === current) return;
    setChanging(preset);
  };

  const change = async () => {
    if (!changing) return;
    if (await save({ preset_id: changing.id })) {
      setChanging(null);
      // what it dictates moved: this card, the chart the post-game explores by; and the swap
      // changed its scenarios, plots, rules, tables, locations and encampments
      for (const key of [
        queryKeys.campaign.preset(campaign.id),
        queryKeys.campaign.explorationChart(campaign.id),
        queryKeys.campaign.scenarios(campaign.id),
        queryKeys.campaign.plots(campaign.id),
        queryKeys.campaign.campaignRules(campaign.id),
        queryKeys.campaign.campaignCharts(campaign.id),
        queryKeys.campaign.locations(campaign.id),
        queryKeys.campaign.encampments(campaign.id),
      ]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    }
  };

  return (
    <SettingsCard title="Preset">
      {/* never "None" while the presets load (William, 1 Dec 2026: "this initial bad state") */}
      {presets.isPending ? (
        <SettingsRowsLoading label="Loading the presets" rows={1} />
      ) : (
        <SettingRow label="Playing" error={error}>
          <select
            aria-label="Published campaign"
            value={current ?? ""}
            disabled={saving || presets.isLoading}
            onChange={(event) => pick(event.target.value)}
            className="min-h-10 w-[280px] border border-strong bg-page px-2.5 text-sm text-ink max-[960px]:w-auto max-[960px]:min-w-0 max-[960px]:flex-1"
          >
            {/* a campaign made without one picks one; none is never offered, as it changes nothing */}
            {current === null ? (
              <option value="" disabled>
                Pick a campaign
              </option>
            ) : null}
            {rows.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </SettingRow>
      )}
      {state.data?.preset_id ? <PresetSets state={state.data} /> : null}

      <ConfirmDialog
        open={Boolean(changing)}
        onOpenChange={(open) => (open ? null : setChanging(null))}
        title="Change the campaign"
        description={changing ? <ChangeSummary preset={changing} /> : null}
        confirmText={saving ? "Saving…" : "Change"}
        confirmVariant="primary"
        isConfirming={saving}
        error={error}
        onConfirm={() => void change()}
      />
    </SettingsCard>
  );
}
