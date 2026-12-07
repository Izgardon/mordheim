import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { StatLabelSpace } from "@/components/ui/stat-boxes";
import { Switch } from "@/components/ui/switch";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

import type { HeroCaster } from "../../../types/warband-types";
import { isGroup, type RosterUnit } from "../unit-view";
import EditGroupModels from "./EditGroupModels";
import EditLists from "./EditLists";
import EditProfile, { EditXpField } from "./EditProfile";
import RaceField from "@/features/races/components/RaceField";
import RaceMaxWarning from "./RaceMaxWarning";
import SkillAccessField from "./SkillAccessField";
import SpellLoresField from "./SpellLoresField";
import type { UnitEditDraft } from "./useUnitEditDraft";

const CASTERS: [HeroCaster, string][] = [
  ["No", "None"],
  ["Wizard", "Wizard"],
  ["Priest", "Priest"],
];

/**
 * The edit form's fields (design E, compact), shared by the web's inline form and the phone's
 * sheet (William's layout): the traits as plain toggles; name, type, race, cost and experience on
 * one row, each as tall as the race -- on a phone name and type share a line, the race takes one of
 * its own and cost and experience share the next (William, 19 Nov 2026). The XP track is the card's,
 * not the form's. Then the profile and skill access side by side, the lists as a 2 x 2 grid, and a
 * group's models.
 */
export default function EditUnitFields({
  entry,
  campaign,
  campaignId,
  warbandId,
  form,
  canCreateRace,
  onAddItem,
}: {
  entry: RosterUnit;
  campaign: CampaignSummary | null;
  campaignId: number;
  warbandId: number;
  form: UnitEditDraft;
  canCreateRace: boolean;
  /** Add item: opens the unit's loadout. */
  onAddItem: () => void;
}) {
  const { kind, unit } = entry;
  const { draft, set } = form;
  const caster = "caster" in draft ? (String(draft.caster) as HeroCaster) : "No";
  const lores = (draft.available_spell_types as string[] | undefined) ?? [];

  const field = (label: string, key: string, numeric = false) => (
    <label className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">
      <span className="flex min-h-5 items-center">{label}</span>
      {numeric ? (
        <NumberInput
          inputSize="sm"
          min={0}
          containerClassName="h-11"
          value={String(draft[key] ?? "")}
          onChange={(event) => set(key, event.target.value)}
        />
      ) : (
        <Input
          inputSize="sm"
          className="h-11 md:h-11"
          value={String(draft[key] ?? "")}
          onChange={(event) => set(key, event.target.value)}
        />
      )}
    </label>
  );
  const toggle = (label: string, key: string) =>
    key in draft ? (
      <Switch
        key={key}
        look="plain"
        checked={Boolean(draft[key])}
        onCheckedChange={(on) => set(key, on)}
      >
        {label}
      </Switch>
    ) : null;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        {toggle("Leader", "is_leader")}
        {toggle("Large", "large")}
        {toggle("Trading action", "trading_action")}
        {toggle("No level ups", "no_level_ups")}
        {toggle("Can be promoted", "promotable")}
        {campaign?.enable_blood_pacts ? toggle("Blood pact", "blood_pacted") : null}
        {"caster" in draft ? (
          <span
            role="group"
            aria-label="Caster"
            className="flex items-center gap-1.5 text-[13px] font-semibold text-text2"
          >
            Caster
            {CASTERS.map(([value, label]) => (
              <Chip
                key={value}
                pressed={caster === value}
                className="min-h-7 px-2 text-xs max-[960px]:min-h-9 max-[960px]:px-3"
                onClick={() => set("caster", value)}
              >
                {label}
              </Chip>
            ))}
          </span>
        ) : null}
      </div>
      {/* every box 44 px, as tall as the race's picker, and set on one line at the foot of the
          row, so a label that wraps (Experience's Half rate) never pushes its box down */}
      <div className="grid grid-cols-2 items-end gap-2 min-[720px]:grid-cols-[1fr_1fr_1.25fr_0.75fr_1.1fr]">
        {field("Name", "name")}
        {field("Type", "unit_type")}
        <RaceField
          // a line of its own on a phone, where the picker's name had no room (William, 19 Nov 2026)
          className="col-span-2 min-[720px]:col-span-1"
          campaignId={campaignId}
          value={(draft.race as number | null) ?? null}
          canCreate={canCreateRace}
          onChange={(raceId) => set("race", raceId)}
        />
        {field(kind === "hireling" ? "Hire fee (gc)" : "Cost (gc)", "price", true)}
        <EditXpField form={form} />
      </div>
      <div className="grid gap-3.5 min-[720px]:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <EditProfile form={form} unitLabel={unit.name} />
          <RaceMaxWarning
            campaignId={campaignId}
            raceId={(draft.race as number | null) ?? null}
            draft={draft}
          />
        </div>
        <div className="flex flex-col gap-3">
          {"available_skills" in draft ? (
            <SkillAccessField
              campaignId={campaignId}
              warbandId={warbandId}
              value={draft.available_skills as Record<string, boolean>}
              onChange={(next) => set("available_skills", next)}
              // beside the profile: the pills on the boxes' line (William, 8 Nov 2026)
              lead={<StatLabelSpace className="hidden min-[720px]:flex" />}
            />
          ) : null}
          {"available_spell_types" in draft && (caster !== "No" || lores.length) ? (
            <SpellLoresField
              campaignId={campaignId}
              value={lores}
              onChange={(next) => set("available_spell_types", next)}
            />
          ) : null}
        </div>
      </div>
      <EditLists
        entry={entry}
        campaignId={campaignId}
        warbandId={warbandId}
        form={form}
        onAddItem={onAddItem}
      />
      {isGroup(entry) ? (
        <EditGroupModels group={entry.unit} form={form} unitType={String(draft.unit_type ?? "")} />
      ) : null}
    </div>
  );
}
