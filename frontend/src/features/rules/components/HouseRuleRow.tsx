import type { ReactNode } from "react";

import { RULE_TEXT } from "@/components/ui/entry-text";
import { ruleLabel } from "@/features/catalogue/utils/entry-status";
import { ReferenceRow } from "@/features/reference/ReferenceList";
import { cn } from "@/lib/utils";

import { categoryLabel } from "../house-rule-categories";
import type { HouseRule } from "../types/rule-types";

/** Its category, with the effect a rule that changes the game has: "Items · Half price armour". */
const kindOf = (rule: HouseRule) =>
  rule.effect_key
    ? `${categoryLabel(rule.category)} · ${ruleLabel(rule.effect_key)}`
    : categoryLabel(rule.category);

/**
 * A house rule as a row that opens to its text, set as the rules panels set theirs: the House rules
 * page's (`children` its Edit button), and the battle Rules sheet's House rules. The row's head
 * already names it and its category, and its chevron closes it, so the body is the text alone.
 */
export default function HouseRuleRow({
  rule,
  open,
  onToggle,
  isMobile,
  children,
}: {
  rule: HouseRule;
  open: boolean;
  onToggle: () => void;
  isMobile: boolean;
  children?: ReactNode;
}) {
  return (
    <ReferenceRow
      id={String(rule.id)}
      open={open}
      onToggle={onToggle}
      name={rule.title}
      sub={kindOf(rule)}
    >
      <div className={isMobile ? "flex flex-col gap-2" : "flex flex-col gap-2 px-3 pb-4"}>
        <p className={cn("m-0 whitespace-pre-line", RULE_TEXT)}>{rule.description}</p>
        {children}
      </div>
    </ReferenceRow>
  );
}
