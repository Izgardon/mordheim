/**
 * An entry's text in three levels that read apart at a glance, by colour as well as size and weight
 * (William, 6 Dec 2026: "hard to discern title with subtitle and then main description quickly"):
 * the reference lists and their open rows, the rule articles and modals, a unit card's tiles and
 * their panels. Sizes stay each place's own; these set the colour, weight and style.
 */

/** The entry's name: the brightest, warm ivory, semibold. */
export const ENTRY_TITLE = "font-semibold text-title";

/** The line about it (its type, list, lore, setting, source): brass italic, one convention everywhere. */
export const ENTRY_SUB = "italic text-subtitle";

/** Its rules and description: a softer parchment grey with room between the lines. */
export const ENTRY_BODY = "text-prose leading-relaxed";

/*
 * Rule text, set as a tidy printed rules page (William, 6 Dec 2026: "the main text on the items and
 * then the description text still seems too big here, it doesnt look tidy i guess"). These take the
 * serif at its own size (no x-height lift, which drew it about a quarter larger than set), so a
 * size here is the size read, on the web and a phone alike. The Rules page's rulebook mirrors them
 * (features/rules/styles/rules.css).
 */

/** A rule's title: the carved capitals, small, semibold and gently spaced. */
export const RULE_TITLE = "font-display text-[14px] font-semibold tracking-[0.05em] text-title";

/** The line under a rule's title (its kind, its chart's note): 13 px of the brass italic. */
export const RULE_SUB = "text-[13px] leading-snug [font-size-adjust:none] italic text-subtitle";

/** A rule's text: 15 px of the serif in the prose grey. */
export const RULE_TEXT = "text-[15px] leading-[1.6] text-prose [font-size-adjust:none]";

/** A closed unit card's lines under the profile (his kit, skills, spells, specials, his XP): 14 px. */
export const CARD_LINE = "text-[14px] leading-[1.45] [font-size-adjust:none]";
