/**
 * The ember for what wants your attention (William, 6 Dec 2026: "I wouldn't mind it in a few more
 * places like the last orders drop down isn't as intense as it needs to be. Unsure if full orange
 * is the answer though"): a trim, never a fill or a glow. Brass stays the accent, red the danger,
 * and the ember key the screen's one main action.
 */

/** A band's ember edge down its left side over a faint warm tint fading out (After the battle, the whole card). */
export const ATTENTION_BAND =
  "bg-[linear-gradient(90deg,var(--ember-tint),transparent_80%)] shadow-[inset_3px_0_0_var(--ember)]";

/** Its icons (a chevron, an arrow, the dice) and a word that leads it. */
export const ATTENTION_TEXT = "text-ember-hi";

/** A chip or bar asking for something: a quiet ember line, the tint and ember letters. */
export const ATTENTION_CHIP = "border-ember-line bg-ember-tint text-ember-hi";
