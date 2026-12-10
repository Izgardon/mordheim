import { firstOnScreen, strikePath, type Box, type Point, type Viewport } from "./strike-geometry";
import type { Strike, StrikeTheme } from "./strike-plan";

/** What the screen holds for a strike when it plays: each card, the sides' chips and the crack. */
export type Measured = {
  killerCard: Box | null;
  killerChip: Box | null;
  victimCard: Box | null;
  victimChip: Box | null;
  /** The victim's stat line, else his card. */
  crack: Box | null;
};

/**
 * One strike laid out: the flight (melee, shooting and magic fly; "other" lands alone), where it
 * lands (the victim's card, else his side's chip in the strip when his side isn't shown), his fall
 * on his card, the killer's ember flash and the medals that drop onto him.
 */
export type Scene = {
  theme: StrikeTheme | null;
  path: { from: Point; to: Point } | null;
  hit: Box | null;
  /** The hit lands on the victim's card (else on a chip: a smaller mark, no fall). */
  onCard: boolean;
  fall: { card: Box; crack: Box } | null;
  flash: Box | null;
  medals: string[];
};

/** At most this many medals drop at once. */
export const MEDALS_SHOWN = 2;

export function sceneOf(strike: Strike, measured: Measured, view: Viewport): Scene | null {
  const victimCard = firstOnScreen([measured.victimCard], view);
  const hit = victimCard ?? firstOnScreen([measured.victimChip], view);
  const flash = strike.theme ? firstOnScreen([measured.killerCard], view) : null;
  const source = flash ?? firstOnScreen([measured.killerChip], view);
  const path = strikePath({
    from: source,
    to: hit,
    view,
    travels: strike.theme !== null && strike.theme !== "other",
  });
  const fall =
    strike.falls && victimCard ? { card: victimCard, crack: measured.crack ?? victimCard } : null;
  const medals = flash ? strike.accolades.slice(0, MEDALS_SHOWN) : [];
  if (!hit && !flash) return null;
  return { theme: strike.theme, path, hit, onCard: hit === victimCard, fall, flash, medals };
}
