import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

import type { HenchmenGroup } from "../../types/warband-types";
import { isCreatureGroup } from "../../utils/companions";

/** A group's living members: the ones still in it. */
export const livingMembers = (group: HenchmenGroup) =>
  group.henchmen.filter((member) => !member.dead);

/**
 * The groups veterans can join (William, 29 Nov 2026: "should only be able to add to groups"):
 * one with a living member, as a group whose members are all dead is gone ("if all dead then
 * veterans cant refill it"), and never a creature's, as animals gain no experience.
 */
export const veteranGroups = (groups: HenchmenGroup[]) =>
  groups.filter(
    (group) => !isCreatureGroup(group) && !group.dead && livingMembers(group).length > 0
  );

/** The veterans' pool left after these recruits, and the XP each joins at (the group's). */
export function VeteranXp({ left, total, each }: { left: number; total: number; each: number }) {
  return (
    <div className="flex flex-col gap-1 border-t border-line pt-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-muted-foreground">Veteran experience to share</span>
        <span className="font-mono text-sm text-text2">
          <span className={cn("font-bold", left < 0 ? "text-danger" : "text-head")}>{left}</span> of{" "}
          {total} left
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-ink">Each joins at the group's XP</span>
        <span className="font-mono text-sm font-bold text-head">{each} XP</span>
      </div>
    </div>
  );
}

/** Which group the recruits join, with its living models and size. */
export function RecruitInto({
  groups,
  into,
  onInto,
}: {
  groups: HenchmenGroup[];
  /** The picked group's id, or null before a pick. */
  into: number | null;
  onInto: (into: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Recruit into" className="flex flex-wrap gap-1.5">
      {groups.map((group) => (
        <Chip
          key={group.id}
          role="radio"
          aria-checked={into === group.id}
          pressed={into === group.id}
          onClick={() => onInto(group.id)}
        >
          {`${group.name} (${livingMembers(group).length}/${group.max_size ?? 5})`}
        </Chip>
      ))}
    </div>
  );
}

/** The picked group's living members, as plain names: who the recruits join. */
export function GroupMembers({ group }: { group: HenchmenGroup }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-bold text-muted-foreground">In the group</span>
      <ul aria-label="In the group" className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
        {livingMembers(group).map((member) => (
          <li key={member.id} className="text-sm text-ink">
            {member.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
