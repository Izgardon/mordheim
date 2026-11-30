/**
 * A house rule's category, in the order the House rules page lists them (William, 30 Nov 2026:
 * "categories such as Campaign, Items, Battle", then "we can simplify those categories, dont need
 * that many"): the server's `HOUSE_RULE_CATEGORIES` (apps/campaigns/models/content.py), which
 * refuses any other.
 */
export const HOUSE_RULE_CATEGORIES = [
  { id: "campaign", label: "Campaign" },
  { id: "items", label: "Items" },
  { id: "battle", label: "Battle" },
] as const;

export type HouseRuleCategory = (typeof HOUSE_RULE_CATEGORIES)[number]["id"];

const ORDER = new Map<string, number>(HOUSE_RULE_CATEGORIES.map(({ id }, index) => [id, index]));

/** A category's name; a category this build doesn't know reads as Campaign, the server's default. */
export const categoryLabel = (id: string) =>
  HOUSE_RULE_CATEGORIES.find((category) => category.id === id)?.label ?? "Campaign";

/** Rules in their categories' order, each category's in the order given (the server's). */
export function byCategory<T extends { category: string }>(rules: readonly T[]) {
  const rank = (rule: T) => ORDER.get(rule.category) ?? HOUSE_RULE_CATEGORIES.length;
  return rules
    .map((rule, index) => ({ rule, index }))
    .sort((a, b) => rank(a.rule) - rank(b.rule) || a.index - b.index)
    .map(({ rule }) => rule);
}
