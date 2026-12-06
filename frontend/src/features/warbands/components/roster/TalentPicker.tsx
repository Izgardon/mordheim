import { useQuery } from "@tanstack/react-query";

import { Chip } from "@/components/ui/chip";

import { talentSkillListsQuery } from "../../api/warbands-henchmen";
import type { HenchmenGroup, WarbandHero } from "../../types/warband-types";
import { buildHenchmenOptions } from "../../utils/levelup-utils";
import type { TalentPick } from "./talent-pick";
import TalentSkillLists from "./TalentSkillLists";

/**
 * The lad's got talent's picks (William: "after rolling you should see the henchmen names and then
 * click a henchman then lock in promote"): the member who joins the heroes, the skill lists he
 * takes from the heroes' as the server offers them (`promote/`, William, 27 Nov 2026) and, at the
 * hero cap, a hero to dismiss to make room. What it picks is the caller's to send.
 */
export default function TalentPicker({
  group,
  campaignId,
  warbandId,
  heroes,
  maxHeroes,
  value,
  onChange,
}: {
  group: HenchmenGroup;
  campaignId: number;
  warbandId: number;
  heroes: WarbandHero[];
  maxHeroes: number | null;
  value: TalentPick;
  onChange: (next: TalentPick) => void;
}) {
  const members = buildHenchmenOptions({
    ...group,
    henchmen: group.henchmen.filter((member) => !member.dead),
  });
  const offer = useQuery(talentSkillListsQuery(campaignId, warbandId, group.id));
  const atCap = maxHeroes !== null && heroes.length >= maxHeroes;
  const label = "text-[11px] font-bold uppercase tracking-[0.12em] text-brass";
  return (
    <>
      {group.promotable === false ? (
        <p className="m-0 text-xs font-semibold text-danger">
          {group.name} can&apos;t be promoted in their rules.
        </p>
      ) : null}
      <span className={label}>Who joins the heroes</span>
      <div role="group" aria-label="Henchman" className="flex flex-wrap gap-1.5">
        {members.map((member) => (
          <Chip
            key={member.id}
            pressed={value.memberId === member.id}
            onClick={() => onChange({ ...value, memberId: member.id })}
          >
            {member.label}
          </Chip>
        ))}
      </div>
      <TalentSkillLists
        offer={offer.data?.skill_lists ?? []}
        pick={offer.data?.pick ?? 0}
        chosen={value.lists}
        onChange={(lists) => onChange({ ...value, lists })}
      />
      {offer.isError ? (
        <p className="m-0 text-xs font-semibold text-danger">
          The heroes&apos; skill lists didn&apos;t load.
        </p>
      ) : null}
      {atCap ? (
        <label className="flex flex-col gap-1 text-xs font-bold text-muted-foreground">
          The warband has {maxHeroes} heroes already. Dismiss one to make room:
          <select
            className="h-9 border border-strong bg-page px-2 text-sm text-ink"
            value={value.dismissId ?? ""}
            onChange={(event) =>
              onChange({
                ...value,
                dismissId: event.target.value ? Number(event.target.value) : null,
              })
            }
          >
            <option value="">Nobody (the promotion is refused at the cap)</option>
            {heroes.map((hero) => (
              <option key={hero.id} value={hero.id}>
                {hero.name} (carried items are lost)
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </>
  );
}
