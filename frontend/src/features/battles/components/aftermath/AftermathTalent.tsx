import type { BattlePostbattleAdvance } from "@/features/battles/types/battle-types";
import TalentPicker from "@/features/warbands/components/roster/TalentPicker";
import type { TalentPick } from "@/features/warbands/components/roster/talent-pick";
import type { HenchmenGroup, WarbandHero } from "@/features/warbands/types/warband-types";

import { useAftermathReadOnly } from "./aftermath-read-only";

/** What the Experience tab needs to resolve a group's lad's got talent there. */
export type TalentContext = {
  campaignId: number;
  warbandId: number;
  groups: HenchmenGroup[];
  heroes: WarbandHero[];
  maxHeroes: number | null;
  /** Each henchman's name in the draft, by id: who was promoted, once he has left his group. */
  names: Record<number, string>;
};

const toPick = (advance: BattlePostbattleAdvance): TalentPick => ({
  memberId: advance.promote ? String(advance.promote.henchman_id) : null,
  lists: advance.promote?.skill_lists ?? [],
  dismissId: advance.promote?.dismiss_hero_id ?? null,
});

/**
 * A group's lad's got talent, resolved in the Experience tab (William, 29 Nov 2026, option a): who
 * joins the heroes and his skill lists, picked as the card picks them and promoted at the step's
 * Next. Locked in, it says who joins.
 */
export default function AftermathTalent({
  advance,
  memberIds,
  talent,
  onChange,
}: {
  advance: BattlePostbattleAdvance;
  /** The group's members in the draft (its result keys' ids). */
  memberIds: number[];
  talent: TalentContext;
  onChange: (advance: BattlePostbattleAdvance) => void;
}) {
  const readOnly = useAftermathReadOnly();
  if (readOnly) {
    const who = advance.promote ? talent.names[advance.promote.henchman_id] : undefined;
    const lists = advance.promote?.skill_lists.join(", ");
    return (
      <p className="m-0 text-[13px] text-ink">
        {who ? `${who} joins the heroes${lists ? ` (${lists})` : ""}` : "Nobody was picked"}
      </p>
    );
  }
  const group = talent.groups.find((entry) =>
    entry.henchmen.some((member) => memberIds.includes(member.id))
  );
  if (!group) return null;
  return (
    <div className="flex flex-col gap-2.5 border border-accent-line bg-panel p-3">
      <TalentPicker
        group={group}
        campaignId={talent.campaignId}
        warbandId={talent.warbandId}
        heroes={talent.heroes}
        maxHeroes={talent.maxHeroes}
        value={toPick(advance)}
        onChange={(pick) =>
          onChange({
            ...advance,
            promote: pick.memberId
              ? {
                  henchman_id: Number(pick.memberId),
                  skill_lists: pick.lists,
                  dismiss_hero_id: pick.dismissId,
                }
              : undefined,
          })
        }
      />
    </div>
  );
}
