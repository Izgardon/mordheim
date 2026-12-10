import type { FormEvent } from "react";
import { useState } from "react";

// components
import { Button } from "@components/button";
import { Input } from "@components/input";
import { useDiscardChanges } from "@/components/ui/discard-changes";
import { SidePanel } from "@/components/ui/side-panel";
import { NumberInput } from "@components/number-input";
import { useCampaignPresets } from "../../api/preset-queries";
import { useSettingsList } from "../../api/settings-queries";
import ContentInPlay from "../settings/ContentInPlay";
import {
  CREATE_DEFAULTS,
  defaultPreset,
  presetValues,
  type CreateValues,
} from "../settings/campaign-preset";
import { DEFAULT_PRESET } from "../settings/content-in-play";
import { Field, FormError } from "../settings/settings-ui";
import CampaignTypeField from "./CampaignTypeField";
import CreateCampaignMore from "./CreateCampaignMore";
import CreateCampaignPreset from "./CreateCampaignPreset";
// types
import type { CampaignCreatePayload } from "../../types/campaign-types";
import { getErrorMessage } from "@/lib/get-error-message";

const DEFAULT_SEATS = 6;

type CreateCampaignDialogProps = {
  onCreate: (payload: CampaignCreatePayload) => Promise<void>;
  /** The trigger's classes (full width on a phone). */
  className?: string;
};

/**
 * Start a campaign: which published campaign you are playing (Mordheim to begin with, William 17
 * Nov 2026), its name, its type (William, 10 Dec 2026: campaign points, the map, both or neither),
 * More settings folded (blood pacts, encampments, trade locations, most heroes, the death roll, the
 * main resource), its seats and the content in play (a grade preset, Up to 1c to begin with); a
 * drawer on the web, a sheet on a phone.
 *
 * The campaign picked dictates the rules: the settings it sets show its values, greyed and still
 * clickable, and departing from one warns. The content in play is only guided by it: its settings
 * are ticked on top of the grade preset's and can be unticked again. Closing with anything filled
 * in asks first (more than 8 inputs).
 */
export default function CreateCampaignDialog({ onCreate, className }: CreateCampaignDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [seats, setSeats] = useState(DEFAULT_SEATS);
  // what the player changed of the type and More settings; the rest is the campaign preset's
  const [changes, setChanges] = useState<Partial<CreateValues>>({});
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const content = useSettingsList({ enabled: open }); // read as the dialog opens
  const campaigns = useCampaignPresets({ enabled: open });
  const [presetId, setPresetId] = useState<number | null>(null);
  // the ticked settings once the player touches them; until then the default preset's
  const [picked, setPicked] = useState<number[] | null>(null);
  const preset = content.data?.presets.find((entry) => entry.grade === DEFAULT_PRESET);
  const rows = campaigns.data ?? [];
  const playing = rows.find((row) => row.id === presetId) ?? defaultPreset(rows);
  const values: CreateValues = { ...CREATE_DEFAULTS, ...presetValues(playing), ...changes };
  const change = (next: Partial<CreateValues>) => setChanges({ ...changes, ...next });
  const settingIds = [
    ...new Set([...(picked ?? preset?.setting_ids ?? []), ...(playing?.setting_ids ?? [])]),
  ];

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setName("");
      setSeats(DEFAULT_SEATS);
      setChanges({});
      setPresetId(null);
      setPicked(null);
      setError("");
    }
  };

  const submit = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await onCreate({
        name: name.trim(),
        max_players: seats,
        enable_campaign_points: values.enable_campaign_points,
        enable_map: values.enable_map,
        enable_blood_pacts: values.enable_blood_pacts,
        enable_encampments: values.enable_encampments,
        enable_locations: values.enable_locations,
        max_heroes: values.max_heroes,
        hero_death_roll: values.hero_death_roll,
        default_resource_name: values.main_resource.trim(),
        preset_id: playing?.id ?? null,
        // the settings in play: the grade preset's unless adjusted, with the campaign's added
        ...(picked || playing?.setting_ids.length
          ? { setting_ids: settingIds }
          : { preset: DEFAULT_PRESET }),
      });
      handleOpenChange(false);
    } catch (errorResponse) {
      setError(getErrorMessage(errorResponse, "Couldn't start the campaign."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const dirty = Boolean(
    name.trim() || presetId || picked || Object.keys(changes).length || seats !== DEFAULT_SEATS
  );
  const discard = useDiscardChanges({ dirty, onClose: () => handleOpenChange(false) });

  return (
    <>
      <Button className={className} onClick={() => handleOpenChange(true)}>
        Create a campaign
      </Button>
      <SidePanel
        open={open}
        onOpenChange={(next) => (next ? handleOpenChange(true) : discard.close())}
        kicker="Campaigns"
        title="Start a new campaign"
        description="Name it, pick its type and what is in play, then share its join code with your players."
        footer={
          <div className="grid w-full grid-cols-[1fr_2fr] gap-2">
            <Button
              variant="secondary"
              className="min-h-12"
              onClick={discard.close}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              className="min-h-12"
              disabled={isSubmitting || !name.trim()}
              onClick={() => void submit()}
            >
              {isSubmitting ? "Starting..." : "Start campaign"}
            </Button>
          </div>
        }
      >
        <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
          <CreateCampaignPreset
            presets={rows}
            picked={playing}
            disabled={isSubmitting}
            onPick={(next) => {
              setPresetId(next.id);
              setChanges({}); // what it sets shows until the player departs from it
            }}
          />
          <Field label="Campaign name" htmlFor="campaign-name">
            <Input
              id="campaign-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              required
              className="h-11 text-base md:h-11"
            />
          </Field>
          <CampaignTypeField values={values} playing={playing} onChange={change} />
          <CreateCampaignMore values={values} playing={playing} onChange={change} />
          <Field label="Seats" htmlFor="campaign-size" hint="2 to 16.">
            <NumberInput
              id="campaign-size"
              min={2}
              max={16}
              value={String(seats)}
              onChange={(event) => setSeats(Number(event.target.value))}
              containerClassName="max-w-[180px]"
              required
            />
          </Field>
          <div className="flex flex-col gap-2">
            <span className={CAPTION_CLASS}>Content in play</span>
            <span className="text-xs text-muted-foreground">
              The warbands, items, skills, spells, hired swords and the rest of the catalogue
              players can use.
            </span>
            {content.data ? (
              <ContentInPlay
                compact
                settings={content.data.settings}
                presets={content.data.presets}
                value={settingIds}
                onChange={setPicked}
              />
            ) : (
              <p className="m-0 text-[13px] text-text2">Up to 1c.</p>
            )}
          </div>
          <FormError message={error} />
        </form>
        {discard.confirm}
      </SidePanel>
    </>
  );
}

const CAPTION_CLASS = "text-[11px] font-bold uppercase tracking-[0.12em] text-brass";
