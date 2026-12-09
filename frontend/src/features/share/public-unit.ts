import { countedNames } from "@/features/warbands/components/roster/counted-names";
import {
  formatXp,
  isCreature,
  statValues,
  type RosterUnit,
} from "@/features/warbands/components/roster/unit-view";
import { itemLabel } from "@/features/warbands/hooks/units/useItemLabel";
import type { Unit } from "@/features/warbands/types/units";

import type { PublicGroup, PublicHero, PublicHireling, PublicItem, PublicWarband } from "./types";

/** A shared warband's unit with its kind, as its card reads it. */
export type PublicEntry =
  | { kind: "hero"; unit: PublicHero }
  | { kind: "henchmen_group"; unit: PublicGroup }
  | { kind: "hireling"; unit: PublicHireling };

/** Its heroes, then its henchmen, then its hired swords and dramatis personae. */
export const publicSections = (warband: PublicWarband) =>
  [
    { title: "Heroes", entries: warband.heroes.map((unit) => ({ kind: "hero", unit }) as const) },
    {
      title: "Henchmen",
      entries: warband.henchmen_groups.map((unit) => ({ kind: "henchmen_group", unit }) as const),
    },
    {
      title: "Hired swords",
      entries: warband.hirelings.map((unit) => ({ kind: "hireling", unit }) as const),
    },
  ].filter((section) => section.entries.length > 0);

/**
 * The roster's own reading of a unit (its metal, marker, type line, profile): the public payload
 * carries every field those helpers read, and none of the rest of the sheet's.
 */
export const asRosterUnit = (entry: PublicEntry) =>
  ({ kind: entry.kind, unit: entry.unit as Unit<typeof entry.kind> }) as RosterUnit;

/** His profile, his movement on his mount where he rides one. */
export const publicProfile = (entry: PublicEntry) => statValues(asRosterUnit(entry)).values;

/** What he is besides his name: "Leader · Human · Large · Wizard". */
export function publicFacts(entry: PublicEntry) {
  const { unit } = entry;
  const caster = "caster" in unit && unit.caster && unit.caster !== "No" ? unit.caster : "";
  return [
    entry.kind === "hero" && entry.unit.is_leader ? "Leader" : "",
    unit.race_name ?? "",
    unit.large ? "Large" : "",
    caster,
  ].filter(Boolean);
}

/** "XP 12½", or null for a creature group, which gains none. */
export function publicXp(entry: PublicEntry) {
  if (isCreature(asRosterUnit(entry))) return null;
  return `XP ${formatXp(Number(entry.unit.xp ?? 0))}`;
}

/** Each item once with its name as his list names it, and how many he carries. */
export function publicKit(entry: PublicEntry, names: PublicWarband["item_names"]) {
  const seen = new Map<string, { item: PublicItem; label: string }>();
  for (const item of entry.unit.items) {
    const label = itemLabel(names, entry.unit, item);
    if (!seen.has(label)) seen.set(label, { item, label });
  }
  const counted = countedNames(entry.unit.items.map((item) => itemLabel(names, entry.unit, item)));
  return { line: counted.join(", "), items: [...seen.values()] };
}

/** A group's models by name, "×3" beside its name. */
export const publicCount = (entry: PublicEntry) =>
  entry.kind === "henchmen_group" ? `×${entry.unit.henchmen.length}` : null;
