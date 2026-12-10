import {
  arcOf,
  centre,
  edgeBox,
  firstOnScreen,
  flight,
  pointsAlong,
  strikePath,
  type Box,
  type Point,
  type Viewport,
} from "./strike-geometry";
import type { Strike, StrikeTheme } from "./strike-plan";

/**
 * What the screen holds for a strike when it plays: each card, the sides' chips and the crack.
 * Each box is the part of it shown (inside its scrolling column), else all of it when none shows,
 * so a strike at one off the screen still knows which way it lies.
 */
export type Measured = {
  killerCard: Box | null;
  killerChip: Box | null;
  victimCard: Box | null;
  victimChip: Box | null;
  /** The victim's stat line, else his card. */
  crack: Box | null;
};

/** Where the hit lands: on the victim's card, on his side's chip, or at the screen's edge. */
export type HitOn = "card" | "chip" | "edge";

/** A flight laid out: where it sets off and lands, its heading, an arrow's arc and a bolt's motes. */
export type Flight = {
  from: Point;
  to: Point;
  angle: number;
  arc: { lift: number; tilt: number };
  motes: { at: number; x: number; y: number }[];
};

/**
 * One strike laid out: the wind-up where the attack sets off (the killer's card or his side's
 * chip), the flight (melee, shooting and magic fly; "other" lands alone), where it lands (the
 * victim's card, else his side's chip, else the screen's edge on the way to them), his fall on his
 * card, the killer's ember flash and the medals that appear on him.
 */
export type Scene = {
  theme: StrikeTheme | null;
  windup: Point | null;
  flight: Flight | null;
  hit: Box | null;
  on: HitOn | null;
  fall: { card: Box; crack: Box } | null;
  flash: Box | null;
  medals: string[];
};

/** At most this many medals appear at once. */
export const MEDALS_SHOWN = 2;

/** Where along its flight a bolt sheds its motes. */
const MOTES_AT = [0.22, 0.4, 0.58, 0.76];

function landing(measured: Measured, view: Viewport): { hit: Box; on: HitOn } | null {
  const card = firstOnScreen([measured.victimCard], view);
  if (card) return { hit: card, on: "card" };
  const chip = firstOnScreen([measured.victimChip], view);
  if (chip) return { hit: chip, on: "chip" };
  // off the screen (the strip scrolled away, a card below): just inside the edge, towards him
  const away = measured.victimCard ?? measured.victimChip;
  return away ? { hit: edgeBox(away, view), on: "edge" } : null;
}

export function sceneOf(strike: Strike, measured: Measured, view: Viewport): Scene | null {
  const landed = landing(measured, view);
  const hit = landed?.hit ?? null;
  const flash = strike.theme ? firstOnScreen([measured.killerCard], view) : null;
  const source = flash ?? (strike.theme ? firstOnScreen([measured.killerChip], view) : null);
  const travels = strike.theme !== null && strike.theme !== "other";
  const path = strikePath({ from: source, to: hit, view, travels });
  const fall =
    strike.falls && landed?.on === "card"
      ? { card: landed.hit, crack: measured.crack ?? landed.hit }
      : null;
  const medals = flash ? strike.accolades.slice(0, MEDALS_SHOWN) : [];
  if (!hit && !flash) return null;
  return {
    theme: strike.theme,
    windup: path && source ? path.from : null,
    flight: path
      ? {
          ...path,
          angle: flight(path.from, path.to).angle,
          arc: strike.theme === "shooting" ? arcOf(path.from, path.to) : { lift: 0, tilt: 0 },
          motes: strike.theme === "magic" ? pointsAlong(path.from, path.to, MOTES_AT) : [],
        }
      : null,
    hit,
    on: landed?.on ?? null,
    fall,
    flash,
    medals,
  };
}

/** Where the hit's middle is. */
export const hitPoint = (scene: Scene): Point | null => (scene.hit ? centre(scene.hit) : null);
