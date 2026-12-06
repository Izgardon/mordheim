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
