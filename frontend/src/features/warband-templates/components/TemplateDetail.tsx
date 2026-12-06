import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { NestedItem, NestedList } from "@/components/ui/nested-list";
import { DetailSection, FactLine, ReferenceDetail } from "@/features/reference/ReferenceDetail";
import WarbandRules from "@/features/warbands/components/rules/WarbandRules";

import { useWarbandTemplate } from "../api/template-queries";
import { fightersFor, rulesFor, termsFor } from "../template-view";
import TemplateFighterCard from "./TemplateFighterCard";
import TemplateLists from "./TemplateLists";
import TemplateUpgrades from "./TemplateUpgrades";

/** A campaign's template says whose it is: its own ("Custom"), or its house version of the book's. */
const sourceLabel = (template: { campaign_id: number | null; replaces?: number | null }) =>
  template.campaign_id === null ? "" : template.replaces ? "House version" : "Custom";

type TemplateDetailProps = {
  campaignId: number;
  templateId: number;
  /** The variant the row's warband type always is; "" when the player picks one. */
  preset: string;
  /** The row's warband type: its own rules show here only (null: a template serving none). */
  typeId: number | null;
  isMobile: boolean;
  /** Opens the template editor (those who edit the catalogue). */
  onEdit?: () => void;
  /** Copy to my lists: offered on a campaign's own list (or its house version of the book's). */
  onCopy?: () => void;
  /** Its page already names it (a workshop's list): the detail leaves its name out. */
  untitled?: boolean;
};

/**
 * An open row of the Warbands page: the template's starting gold and warband size, its variant
 * switch (the type's own variant first), its rule pills (the warband sheet's rules modal), its
 * heroes and henchmen, and, beside them, its equipment lists and upgrades.
 */
export default function TemplateDetail({
  campaignId,
  templateId,
  preset,
  typeId,
  isMobile,
  onEdit,
  onCopy,
  untitled = false,
}: TemplateDetailProps) {
  const query = useWarbandTemplate(campaignId, templateId);
  const [picked, setPicked] = useState<string | null>(null);
  const template = query.data;

  if (!template) {
    return (
      <p className="m-0 px-4 py-4 text-sm text-text2">
        {query.isError ? "Unable to load this warband." : "Loading…"}
      </p>
    );
  }

  const variant = picked ?? (preset || template.variants[0]?.key || "");
  // on the web at the top of the right-hand column; on a phone above the figures, not under the lists
  const copy = onCopy && template.campaign_id === campaignId ? onCopy : undefined;
  const editButton =
    onEdit || copy ? (
      <div className="flex flex-wrap gap-2">
        {onEdit ? (
          <Button variant="secondary" className="min-h-10" onClick={onEdit}>
            Edit list
          </Button>
        ) : null}
        {copy ? (
          <Button variant="secondary" className="min-h-10" onClick={copy}>
            Copy to my lists
          </Button>
        ) : null}
      </div>
    ) : null;
  const terms = termsFor(template, variant);
  const shown = fightersFor(template.fighters, variant);
  const heroes = shown.filter((fighter) => fighter.kind === "hero");
  const henchmen = shown.filter((fighter) => fighter.kind === "henchman");
  const card = (fighter: (typeof template.fighters)[number]) => (
    <NestedItem key={fighter.id}>
      <TemplateFighterCard fighter={fighter} template={template} variant={variant} />
    </NestedItem>
  );

  return (
    <ReferenceDetail
      title={untitled ? "" : template.name}
      kind={[sourceLabel(template), template.source].filter(Boolean).join(" · ")}
      isMobile={isMobile}
      aside={
        <>
          {isMobile ? null : editButton}
          <TemplateLists lists={template.lists} variant={variant} isMobile={isMobile} />
          <TemplateUpgrades upgrades={template.upgrades} />
        </>
      }
    >
      {isMobile ? editButton : null}
      <FactLine
        facts={[
          { label: "Starting gold", value: `${terms.gold} gc` },
          { label: "Warband size", value: terms.mostWarriors },
        ]}
      />
      {template.variants.length ? (
        <div role="group" aria-label="Variant" className="flex flex-wrap gap-1.5">
          {template.variants.map((entry) => (
            <Chip
              key={entry.key}
              pressed={entry.key === variant}
              onClick={() => setPicked(entry.key)}
            >
              {entry.name}
            </Chip>
          ))}
        </div>
      ) : null}
      <WarbandRules
        warbandName={template.name}
        rules={rulesFor(template, variant, typeId)}
        canEdit={false}
      />
      {heroes.length ? (
        <DetailSection title="Heroes">
          <NestedList label="Heroes">{heroes.map(card)}</NestedList>
        </DetailSection>
      ) : null}
      {henchmen.length ? (
        <DetailSection title="Henchmen">
          <NestedList label="Henchmen">{henchmen.map(card)}</NestedList>
        </DetailSection>
      ) : null}
    </ReferenceDetail>
  );
}
