import { useState, type ReactNode } from "react";

import { Chip } from "@/components/ui/chip";
import { NestedItem, NestedList } from "@/components/ui/nested-list";
import { DetailSection, FactLine, ReferenceDetail } from "@/features/reference/ReferenceDetail";
import WarbandRules from "@/features/warbands/components/rules/WarbandRules";

import { fightersFor, rulesFor, termsFor } from "../template-view";
import type { WarbandTemplate } from "../types/template-types";
import TemplateFighterCard from "./TemplateFighterCard";
import TemplateLists from "./TemplateLists";
import TemplateUpgrades from "./TemplateUpgrades";

/** What a whole template shows: a campaign's, or a shared list's public page. */
export type ShownTemplate = Pick<
  WarbandTemplate,
  "name" | "gold" | "most_warriors" | "variants" | "rules" | "lists" | "fighters" | "upgrades"
>;

type TemplateBodyProps = {
  template: ShownTemplate;
  /** The variant the row's warband type always is; "" when the player picks one. */
  preset: string;
  /** The row's warband type: its own rules show here only (null: a template serving none). */
  typeId: number | null;
  isMobile: boolean;
  /** The web's heading ("": none, its page names it) and the line beside it. */
  title: string;
  kind?: string;
  /** Its buttons: at the top of the right-hand column on the web, above the figures on a phone. */
  actions?: ReactNode;
};

/**
 * A whole template: its starting gold and warband size, its variant switch (the type's own variant
 * first), its rule pills (the warband sheet's rules modal), its heroes and henchmen, and, beside
 * them, its equipment lists and upgrades.
 */
export default function TemplateBody({
  template,
  preset,
  typeId,
  isMobile,
  title,
  kind,
  actions,
}: TemplateBodyProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const variant = picked ?? (preset || template.variants[0]?.key || "");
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
      title={title}
      kind={kind}
      isMobile={isMobile}
      aside={
        <>
          {isMobile ? null : actions}
          <TemplateLists lists={template.lists} variant={variant} isMobile={isMobile} />
          <TemplateUpgrades upgrades={template.upgrades} />
        </>
      }
    >
      {isMobile ? actions : null}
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
