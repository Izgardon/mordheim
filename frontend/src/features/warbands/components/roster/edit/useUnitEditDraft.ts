import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  STAT_FIELDS as CATALOGUE_STAT_FIELDS,
  statInput,
  statToSend,
} from "@/features/catalogue/utils/statblock";
import { getErrorMessage } from "@/lib/get-error-message";

import { useWarbandCacheUpdate, type WarbandUpdate } from "../../../api/warband-cache";
import { unitApi, type UnitBatch } from "../../../units/unit-api";
import type { UnitKindKey } from "../../../types/units";
import type { ShareChoice } from "../../../hooks/units/useGroupLoadout";
import type { Henchman } from "../../../types/warband-types";
import { buildAvailableSkillsPayload, parseAvailableSkills } from "../../../utils/warband-utils";
import { NAME_NEEDED } from "../../recruit/RecruitNameField";
import { LIST_KEY, isGroup, type RosterUnit } from "../unit-view";

export const STAT_FIELDS = {
  M: "movement",
  WS: "weapon_skill",
  BS: "ballistic_skill",
  S: "strength",
  T: "toughness",
  W: "wounds",
  I: "initiative",
  A: "attacks",
  Ld: "leadership",
  Sv: "armour_save",
} as const;

/** The nine characteristics' fields (the save aside), which may be written. */
const STAT_KEY_FIELDS = CATALOGUE_STAT_FIELDS.map(({ key }) => key);

const REMOVED_KEY = {
  hero: "removedHeroIds",
  henchmen_group: "removedHenchmenGroupIds",
  hireling: "removedHirelingIds",
} as const;

/** A recruit's loadout row: bought with him (in his cost), taken from the stash, or he joins without it. */
export type KitChoice = "buy" | "stash" | "without";
/**
 * A model in the edit form: a new one carries his kit choices, by loadout row id; a saved one his
 * missing games as typed (William, 25 Nov 2026: a henchman misses games on his own).
 */
export type MemberDraft = Omit<Partial<Henchman>, "missing_games"> & {
  kit?: Record<number, KitChoice>;
  missing_games?: number | string;
};

const kitLists = (kit: Record<number, KitChoice> = {}) => {
  const rows = (choice: KitChoice) =>
    Object.entries(kit).flatMap(([row, picked]) => (picked === choice ? [Number(row)] : []));
  return { from_stash: rows("stash"), without: rows("without") };
};

export type Named = { id: number; name: string; type?: string | null };
export type EditLists = { skills: Named[]; specials: Named[]; spells: Named[] };
type Draft = Record<string, unknown>;

/**
 * The profile a save sends: each box as typed ("4", "1(2)", "D6": the server reads it), an empty
 * box as 0; the save as typed ("4+", "4"), empty or a dash for none.
 */
export function statsPayload(draft: Record<string, unknown>) {
  return Object.fromEntries(
    Object.values(STAT_FIELDS).map((field) => {
      if (field !== "armour_save") return [field, statToSend(draft[field])];
      const save = String(draft[field] ?? "").trim();
      return [field, save === "" || save === "-" ? null : save];
    })
  );
}

/** The profile boxes as the form shows them, from the unit as the roster holds it now. */
function profileOf(entry: RosterUnit): Draft {
  const { unit } = entry;
  return {
    armour_save: unit.armour_save ?? "",
    ...Object.fromEntries(
      STAT_KEY_FIELDS.map((field) => [field, statInput(unit[field], unit.written_stats?.[field])])
    ),
  };
}

/**
 * The form while the unit changes under it (an item bought from its Add item moves his save): each
 * box the player hasn't touched takes the unit's new value, and a box he typed in keeps his.
 */
export function followProfile(draft: Draft, base: Draft, live: Draft): Draft {
  const next = { ...draft };
  for (const [field, value] of Object.entries(live)) {
    if (String(draft[field] ?? "") === String(base[field] ?? "")) next[field] = value;
  }
  return next;
}

/** An update sends only the profile boxes the player changed, so it never undoes a save an item moved. */
export function changedProfile(payload: Draft, draft: Draft, base: Draft): Draft {
  const sent = { ...payload };
  for (const field of Object.values(STAT_FIELDS)) {
    if (String(draft[field] ?? "") === String(base[field] ?? "")) delete sent[field];
  }
  return sent;
}

function initialDraft(entry: RosterUnit): Draft {
  const { unit } = entry;
  return {
    name: unit.name ?? "",
    unit_type: unit.unit_type ?? "",
    race: unit.race_id ?? null,
    price: unit.price ?? 0,
    xp: unit.xp ?? 0,
    half_rate: Boolean(unit.half_rate),
    // a group misses no games of its own: its members do
    ...(entry.kind === "henchmen_group"
      ? {}
      : {
          missing_games: entry.unit.missing_games ?? 0,
          missing_reason: entry.unit.missing_reason ?? "",
        }),
    notes: unit.notes ?? "",
    large: Boolean(unit.large),
    ...profileOf(entry),
    ...("is_leader" in unit
      ? { is_leader: Boolean(unit.is_leader), trading_action: Boolean(unit.trading_action) }
      : {}),
    ...("caster" in unit ? { caster: unit.caster ?? "No" } : {}),
    ...("pending_skills" in unit
      ? {
          pending_skills: unit.pending_skills ?? 0,
          pending_spells: unit.pending_spells ?? 0,
          pending_specials: unit.pending_specials ?? 0,
        }
      : {}),
    ...("available_skills" in unit
      ? { available_skills: parseAvailableSkills(unit.available_skills) }
      : {}),
    ...(entry.kind === "hireling"
      ? {
          no_level_ups: Boolean(entry.unit.no_level_ups),
          blood_pacted: Boolean(entry.unit.blood_pacted),
        }
      : {}),
    // the templates plan, phase 2: his spell lores, and whether the group can be promoted
    ...("available_spell_types" in unit
      ? { available_spell_types: unit.available_spell_types ?? [] }
      : {}),
    ...(entry.kind === "henchmen_group" ? { promotable: entry.unit.promotable !== false } : {}),
  };
}

/** One unit's edit form state, the payload it saves and the batch save itself (one unit). */
export function useUnitEditDraft(entry: RosterUnit, campaignId: number, warbandId: number) {
  const { kind, unit } = entry;
  const queryClient = useQueryClient();
  const updateCache = useWarbandCacheUpdate();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(entry));
  // the profile the form last read from the unit, which the boxes left alone keep following
  const live = profileOf(entry);
  const liveKey = JSON.stringify(live);
  const [base, setBase] = useState<{ key: string; profile: Draft }>({
    key: liveKey,
    profile: live,
  });
  if (base.key !== liveKey) {
    setBase({ key: liveKey, profile: live });
    setDraft((current) => followProfile(current, base.profile, live));
  }
  const [lists, setLists] = useState<EditLists>({
    skills: (unit.skills ?? []) as Named[],
    specials: (unit.specials ?? []) as Named[],
    spells: ("spells" in unit ? (unit.spells ?? []) : []) as Named[],
  });
  const [members, setMembers] = useState<MemberDraft[]>(isGroup(entry) ? entry.unit.henchmen : []);
  // members the form removed, and where each one's share of the loadout goes (henchmen loadouts)
  const [dismissed, setDismissed] = useState<Record<number, ShareChoice>>({});
  const [saving, setSaving] = useState(false);
  // every member needs a name (William, 26 Nov 2026): a save with one blank says so under it first
  const [namesTried, setNamesTried] = useState(false);
  const memberNameError = (index: number) =>
    namesTried && !members[index]?.name?.trim() ? NAME_NEEDED : null;
  const named = () => {
    setNamesTried(true);
    return members.every((member) => member.name?.trim());
  };
  const set = (key: string, value: unknown) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const payload = () => {
    const { available_skills: access, ...rest } = draft;
    return {
      ...rest,
      price: Number(draft.price) || 0,
      xp: Number(draft.xp) || 0,
      ...("missing_games" in draft ? { missing_games: Number(draft.missing_games) || 0 } : {}),
      ...statsPayload(draft),
      ...(access
        ? { available_skills: buildAvailableSkillsPayload(access as Record<string, boolean>) }
        : {}),
      skill_ids: lists.skills.map((skill) => skill.id),
      special_ids: lists.specials.map((special) => special.id),
      ...(kind === "henchmen_group" ? {} : { spell_ids: lists.spells.map((spell) => spell.id) }),
      ...(isGroup(entry)
        ? {
            henchmen: [
              ...members.map(({ id, name, dead, kit, missing_games, missing_reason }) => ({
                id,
                name,
                dead,
                ...(id === undefined
                  ? kitLists(kit)
                  : {
                      missing_games: Number(missing_games) || 0,
                      missing_reason: missing_reason ?? "",
                    }),
              })),
              ...Object.entries(dismissed).map(([id, share]) => ({
                id: Number(id),
                dismiss: share,
              })),
            ],
          }
        : {}),
    };
  };

  /** Saves `body` through the kind's batch endpoint; true when it saved. */
  const run = async (body: UnitBatch<UnitKindKey>) => {
    setSaving(true);
    try {
      const result = await unitApi(kind).batch(warbandId, body as never);
      updateCache(warbandId, {
        [LIST_KEY[kind]]: result.units,
        summary: result.summary,
        ...(body.dismiss ? { [REMOVED_KEY[kind]]: body.dismiss } : {}),
      } as WarbandUpdate);
      void queryClient.invalidateQueries({
        queryKey: ["campaign", campaignId, "warband", warbandId],
      });
      return true;
    } catch (error) {
      toast.error("That didn't save.", { description: getErrorMessage(error) });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const save = async () =>
    named() &&
    run({
      update: [
        {
          id: unit.id,
          updated_at: unit.updated_at,
          ...changedProfile(payload(), draft, base.profile),
        },
      ],
    });
  const duplicate = async () =>
    named() &&
    run({
      create: [
        {
          ...payload(),
          ...(isGroup(entry) ? { henchmen: members.map(({ name }) => ({ name })) } : {}),
          name: `${draft.name || draft.unit_type} (copy)`,
        },
      ],
    });
  const dismiss = () => run({ dismiss: [unit.id] });

  return {
    draft,
    set,
    lists,
    setLists,
    members,
    setMembers,
    dismissed,
    setDismissed,
    memberNameError,
    saving,
    save,
    duplicate,
    dismiss,
  };
}

export type UnitEditDraft = ReturnType<typeof useUnitEditDraft>;
