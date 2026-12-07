import { Button } from "@/components/ui/button";
import {
  DetailSection,
  Flavour,
  ReferenceDetail,
  RuleBlock,
  TagList,
} from "@/features/reference/ReferenceDetail";
import { ProfileStrip } from "@/features/reference/profile";

import { beastKindLabel } from "../bestiary-kinds";
import { useBestiaryEntryDetail } from "../hooks/useBestiaryEntryDetail";
import type { BestiaryEntrySummary } from "../types/bestiary-types";
import { shopLine } from "../utils/beast-shop";

/** "Creature · Large · Wizard · Rating 40": a beast's kind, what marks it out and its rating. */
export const kindLine = (entry: BestiaryEntrySummary) =>
  [
    beastKindLabel(entry.kind),
    entry.large ? "Large" : "",
    entry.caster && entry.caster !== "No" ? entry.caster : "",
    entry.rating !== null && entry.rating !== undefined ? `Rating ${entry.rating}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

/** The open beast: its profile, specials, skills, spells and kit (read on opening). */
export default function BeastDetail({
  campaignId,
  entry,
  isMobile,
  onEdit,
}: {
  campaignId: number;
  entry: BestiaryEntrySummary;
  isMobile: boolean;
  onEdit?: () => void;
}) {
  const detail = useBestiaryEntryDetail(campaignId, entry.id);
  const full = detail.entry;
  const rules = full
    ? [
        ...full.specials.map((special) => ({ key: `special-${special.id}`, ...special })),
        ...full.skills.map((skill) => ({ key: `skill-${skill.id}`, ...skill })),
        ...full.spells.map((spell) => ({
          key: `spell-${spell.id}`,
          ...spell,
          description: spell.description ?? "",
        })),
      ]
    : [];
  const aside = (
    <>
      <DetailSection title="In the store">
        <span className="text-[13px] text-ink">{shopLine(entry)}</span>
      </DetailSection>
      {full?.equipment.length ? (
        <DetailSection title="Carries">
          <TagList
            tags={full.equipment.map(({ item, quantity }) => ({
              label: quantity > 1 ? `${item.name} ×${quantity}` : item.name,
            }))}
          />
        </DetailSection>
      ) : null}
      {entry.kind === "mount" && entry.rating_bonus ? (
        <DetailSection title="Rating">
          <span className="text-[13px] text-ink">+{entry.rating_bonus} to its rider</span>
        </DetailSection>
      ) : null}
      {onEdit ? (
        <Button variant="secondary" className="min-h-10 self-start" onClick={onEdit}>
          Edit entry
        </Button>
      ) : null}
    </>
  );
  return (
    <ReferenceDetail title={entry.name} kind={kindLine(entry)} isMobile={isMobile} aside={aside}>
      {entry.description?.trim() ? <Flavour>{entry.description}</Flavour> : null}
      {entry.has_profile ? (
        <ProfileStrip profile={entry} />
      ) : (
        <span className="text-[13px] text-muted-foreground">No profile.</span>
      )}
      {detail.error && !full ? <p className="m-0 text-sm text-danger">{detail.error}</p> : null}
      {!full && !detail.error ? (
        <span className="text-[13px] text-muted-foreground">Reading its rules…</span>
      ) : null}
      {rules.length ? (
        <div className="flex flex-col gap-2.5">
          {rules.map((rule) => (
            <RuleBlock
              key={rule.key}
              name={rule.name}
              kind={"kind" in rule ? rule.kind : undefined}
              category={"category" in rule ? rule.category : undefined}
            >
              {rule.description}
            </RuleBlock>
          ))}
        </div>
      ) : null}
    </ReferenceDetail>
  );
}
