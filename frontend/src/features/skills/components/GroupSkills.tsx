import { Button } from "@/components/ui/button";
import { ENTRY_BODY } from "@/components/ui/entry-text";
import { NESTED_NAME, NESTED_SUB, NestedItem, NestedList } from "@/components/ui/nested-list";
import { useSettingsById } from "@/features/campaigns/api/settings-queries";
import { entrySettingName } from "@/features/reference/in-play";
import { ReferenceDetail } from "@/features/reference/ReferenceDetail";
import { useOwnWords } from "@/features/reference/own-words";
import { rowDomId } from "@/features/reference/ReferenceList";
import { cn } from "@/lib/utils";

import type { SkillGroupRow } from "../skill-group-rows";
import type { Skill, SkillGroup } from "../types/skill-types";

type GroupSkillsProps = {
  row: SkillGroupRow;
  /** The skill a link or a save landed on (`?open=`): scrolled to here when this row holds it. */
  openId: string | null;
  /** Whether Edit shows on a skill or the group (its campaign's flags: `canEditEntry`). */
  canEdit: (entry: Skill | SkillGroup) => boolean;
  onEditSkill: (skill: Skill) => void;
  onEditGroup: (group: SkillGroup) => void;
  isMobile: boolean;
};

/**
 * An open skill group: each of its skills with its setting (William, 7 Nov 2026: "others should
 * exist in the expanded part") and rules, Edit skill beside each.
 */
export default function GroupSkills({
  row,
  openId,
  canEdit,
  onEditSkill,
  onEditGroup,
  isMobile,
}: GroupSkillsProps) {
  const settings = useSettingsById();
  const own = useOwnWords().Place;
  const { group } = row;
  return (
    <ReferenceDetail isMobile={isMobile}>
      {group && canEdit(group) ? (
        <Button
          variant="secondary"
          className="min-h-10 self-start"
          onClick={() => onEditGroup(group)}
        >
          Edit skill group
        </Button>
      ) : null}
      {row.skills.length === 0 ? (
        <p className="m-0 text-sm text-text2">No skills in this group.</p>
      ) : (
        // the group's skills in its well (the shared nested style, William, 6 Dec 2026)
        <NestedList label={`${row.name} skills`}>
          {row.skills.map((skill) => {
            const key = String(skill.id);
            return (
              <NestedItem
                key={key}
                id={key === openId ? rowDomId(key) : undefined}
                on={key === openId}
                className="flex flex-col gap-1.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <h3 className={cn("m-0", NESTED_NAME)}>{skill.name}</h3>
                    <span className={NESTED_SUB}>{entrySettingName(skill, settings, own)}</span>
                  </div>
                  {canEdit(skill) ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Edit skill ${skill.name}`}
                      className="shrink-0"
                      onClick={() => onEditSkill(skill)}
                    >
                      Edit skill
                    </Button>
                  ) : null}
                </div>
                {skill.description ? (
                  <p className={cn("m-0 whitespace-pre-line text-sm", ENTRY_BODY)}>
                    {skill.description}
                  </p>
                ) : null}
              </NestedItem>
            );
          })}
        </NestedList>
      )}
    </ReferenceDetail>
  );
}
