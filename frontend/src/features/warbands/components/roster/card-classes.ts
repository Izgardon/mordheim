/** The unit card's own pieces of look (UnitCard). */

/**
 * Advance ready, centred on the card's top edge, half outside it (William: "on top, 50% or so
 * inside the card 50% outside centered so it is always top level visible and most prominent"),
 * open or closed; it pops in when the advance comes.
 */
export const ADVANCE =
  "advance-pop absolute left-1/2 top-0 z-10 inline-flex min-h-[28px] -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap border border-primary bg-primary px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-foreground shadow-[0_4px_14px_var(--color-shadow)]";

/**
 * A hero's name on a warm brass band (William, 7 Dec 2026: "make the unit cards clearer between
 * heroes, hench and hired swords"), run out to the card's edges over its padding.
 */
export const NAME_BAND =
  "-mx-3.5 -mt-3.5 bg-fill-brass-band px-3.5 pb-2.5 pt-3.5 shadow-[inset_0_-1px_0_rgba(184,138,78,0.22)]";
