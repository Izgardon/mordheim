/**
 * A house rule's category (William, 30 Nov 2026: "categories such as Campaign, Items, Battle and
 * any other good categories you can think of"), in the order the House rules page lists them: the
 * server's `HOUSE_RULE_CATEGORIES` (apps/campaigns/models/content.py), which refuses any other.
 */
export const HOUSE_RULE_CATEGORIES = [
  { id: "campaign", label: "Campaign" },
  { id: "warband", label: "Warband" },
  { id: "items", label: "Items" },
  { id: "battle", label: "Battle" },
  { id: "magic", label: "Magic" },
  { id: "aftermath", label: "Aftermath" },
  { id: "other", label: "Other" },
] as const;

export type HouseRuleCategory = (typeof HOUSE_RULE_CATEGORIES)[number]["id"];

const ORDER = new Map<string, number>(HOUSE_RULE_CATEGORIES.map(({ id }, index) => [id, index]));

/** A category's name; a category this build doesn't know reads as Other. */
export const categoryLabel = (id: string) =>
  HOUSE_RULE_CATEGORIES.find((category) => category.id === id)?.label ?? "Other";

/** Rules in their categories' order, each category's in the order given (the server's). */
export function byCategory<T extends { category: string }>(rules: readonly T[]) {
  const rank = (rule: T) => ORDER.get(rule.category) ?? ORDER.get("other")!;
  return rules
    .map((rule, index) => ({ rule, index }))
    .sort((a, b) => rank(a.rule) - rank(b.rule) || a.index - b.index)
    .map(({ rule }) => rule);
}
