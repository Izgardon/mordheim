import type { ParticipantRoster } from "@/features/battles/components/prebattle/prebattle-types";
import type {
  BattleNeutralCreature,
  BattleNeutralGroup,
} from "@/features/battles/types/battle-types";

import type { CombatOption } from "./CombatPicker";
import {
  BATTLE_SECTIONS,
  battleSectionLabel,
  battleSections,
  type BattleSections,
  type BattleSide,
  type BattleUnitView,
} from "./battle-units";
import { rangedWeapons } from "./ranged-weapons";

const HENCHMEN = BATTLE_SECTIONS.find((section) => section.key === "henchman")?.label ?? "";

const standing = (view: BattleUnitView) => view.status !== "out_of_action";

/**
 * A side's models as the Melee and Ranged pickers list them: heroes, hired swords, animals and
 * temporary units one by one, and a henchmen group once by its name (William, 24 Nov 2026: "we
 * only need to show the henchmen group names dont individual"), read from its first member still
 * standing. With `onlyStanding`, those out of action (and a group with nobody left) are left out.
 * With `ranged`, only those carrying a ranged weapon, each with its weapons (William, 10 Dec 2026:
 * "only allow you to choose your models that have a ranged weapon"): a group by the first member
 * who carries one, so a member's gap on the row counts.
 */
export function sideOptions(
  sections: BattleSections,
  {
    onlyStanding = false,
    ranged = false,
    side,
  }: { onlyStanding?: boolean; ranged?: boolean; side?: string } = {}
): CombatOption[] {
  const armed = (view: BattleUnitView) => !ranged || rangedWeapons(view.unit).length > 0;
  const keep = (view: BattleUnitView) => (!onlyStanding || standing(view)) && armed(view);
  const heading = (label: string) => (side ? `${side} · ${label}` : label);
  const weapons = (view: BattleUnitView) => (ranged ? { weapons: rangedWeapons(view.unit) } : {});
  const single = (view: BattleUnitView): CombatOption => ({
    key: view.unit.key,
    name: view.unit.displayName,
    stats: view.stats,
    section: heading(battleSectionLabel(view.unit)),
    ...weapons(view),
  });
  const groups = sections.groups.flatMap(({ group, members }): CombatOption[] => {
    const first =
      members.find((view) => standing(view) && armed(view)) ??
      (onlyStanding ? undefined : members.find(armed));
    if (!first) return [];
    return [
      {
        key: `group:${group.id}`,
        name: group.name,
        stats: first.stats,
        section: heading(HENCHMEN),
        ...weapons(first),
      },
    ];
  });
  return [
    ...sections.heroes.filter(keep).map(single),
    ...groups,
    ...sections.swords.filter(keep).map(single),
    ...sections.pets.filter(keep).map(single),
    ...sections.temporary.filter(keep).map(single),
  ];
}

/**
 * A neutral group's kinds, each once by its type under the group's name, read from its first
 * creature still standing (or its first, with none standing).
 */
function neutralOptions(group: BattleNeutralGroup): CombatOption[] {
  const firsts = new Map<string, BattleNeutralCreature>();
  for (const creature of group.creatures) {
    const known = firsts.get(creature.creature_type);
    if (!known || (known.status === "out_of_action" && creature.status !== "out_of_action"))
      firsts.set(creature.creature_type, creature);
  }
  return [...firsts.entries()].map(([type, creature]) => ({
    key: `neutral:${group.key}:${type}`,
    name: type || creature.name,
    stats: creature.stats ?? {},
    section: group.name,
  }));
}

/**
 * Yours (still standing), your shooters (still standing, with a ranged weapon) and theirs: every
 * other side's, each kind in a neutral group once.
 */
export function combatOptions(
  sections: BattleSections | null,
  otherSides: BattleSide[],
  rosters: Record<number, ParticipantRoster | undefined>
) {
  const yours = sections ? sideOptions(sections, { onlyStanding: true }) : [];
  const shooters = sections ? sideOptions(sections, { onlyStanding: true, ranged: true }) : [];
  // with more than one other side, each heading names whose models they are
  const several = otherSides.length > 1;
  const theirs = otherSides.flatMap((entry): CombatOption[] =>
    entry.kind === "neutral"
      ? neutralOptions(entry.group)
      : sideOptions(battleSections(entry.participant, rosters[entry.participant.user.id]), {
          side: several ? entry.name : undefined,
        })
  );
  return { yours, shooters, theirs };
}
