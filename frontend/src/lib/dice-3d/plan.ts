/**
 * What a roll looks like on the table: our dice ("2D6+1", "D66", "D3", "D100") and the faces we
 * already have (rolled by `lib/dice`, typed in, or another player's), turned into the bodies the
 * tray throws. Pure, so the mapping is tested without WebGL.
 */

/** A roll to show: its dice as the rules write them and the values it came out as. */
export type ShownRoll = {
  /** "D6", "2D6+1", "D66", "3D100": the notation the roller and the log use. */
  dice: string;
  /**
   * One value per die of the notation (a D66's 35, a D100's 42), or for a D66 its two faces per
   * roll, tens then units ([3, 5]), as `DiceEntry`'s boxes give them.
   */
  values: number[];
  /** Whose roll it is, for another player's ("Anna · Reikland Mercs"). */
  who?: string;
  /** What for. */
  reason?: string;
  /** The die colour: the warband's `dice_color`, else the theme's accent. */
  colour?: string | null;
};

/** The tray's die types we throw (pollyroll's names; a D3 is its marked cube, `dF`). */
export type BodyType = "d6" | "d8" | "d10" | "d12" | "d20" | "d100" | "dF";

/** One die the tray throws: its type, the value it lands on in the tray's terms, its wave. */
export type Body = { type: BodyType; value: number; wave: 0 | 1 };

export type RollPlan = {
  /** "2d6+1" for the tray's own reading of the roll (its dice and modifier). */
  notation: string;
  bodies: Body[];
  modifier: number;
  /** The values as the roll reads them (a D66's 35), and their total with the modifier. */
  values: number[];
  total: number;
  /** "D6", "D66", "D3", "D100", ...: the die, for the fallback's cubes and tokens. */
  die: string;
  count: number;
};

const NOTATION = /^(\d*)D(\d+)([+-]\d+)?$/i;
const TRAY_DIE: Record<number, BodyType> = { 6: "d6", 8: "d8", 10: "d10", 12: "d12", 20: "d20" };

/** The dice of a notation, or null for one we can't throw. */
export function parseDice(dice: string) {
  const match = NOTATION.exec(dice.trim().replace(/\s+/g, ""));
  if (!match) return null;
  const count = Number(match[1] || 1);
  const sides = Number(match[2]);
  const modifier = Number(match[3] ?? 0);
  if (count < 1 || count > 30) return null;
  if (sides !== 66 && sides !== 3 && sides !== 100 && !TRAY_DIE[sides]) return null;
  return { count, sides, modifier };
}

const inRange = (value: number, low: number, high: number) =>
  Number.isInteger(value) && value >= low && value <= high;

/** A D66's values as tens-and-units numbers, whether given combined (35) or as faces (3, 5). */
function d66Values(values: number[], count: number) {
  if (values.length === count * 2 && values.every((v) => inRange(v, 1, 6))) {
    return Array.from({ length: count }, (_, i) => values[i * 2] * 10 + values[i * 2 + 1]);
  }
  return values;
}

/** One value's bodies: a D66 two d6 (the tens thrown first, the units after them). */
function bodiesOf(sides: number, value: number): Body[] | null {
  if (sides === 66) {
    const tens = Math.floor(value / 10);
    const units = value % 10;
    if (!inRange(tens, 1, 6) || !inRange(units, 1, 6)) return null;
    return [
      { type: "d6", value: tens, wave: 0 },
      { type: "d6", value: units, wave: 1 },
    ];
  }
  // a D3 is a d6 marked 1, 1, 2, 2, 3, 3 (the tray's dF cube, labelled so): -1, 0, +1
  if (sides === 3) return inRange(value, 1, 3) ? [{ type: "dF", value: value - 2, wave: 0 }] : null;
  if (sides === 100) return inRange(value, 1, 100) ? [{ type: "d100", value, wave: 0 }] : null;
  const type = TRAY_DIE[sides];
  return type && inRange(value, 1, sides) ? [{ type, value, wave: 0 }] : null;
}

const term = (count: number, type: BodyType) => `${count}${type}`;

/** The plan for a roll, or null when its dice or values don't fit (nothing is thrown then). */
export function planRoll(roll: Pick<ShownRoll, "dice" | "values">): RollPlan | null {
  const parsed = parseDice(roll.dice);
  if (!parsed) return null;
  const { count, sides, modifier } = parsed;
  const values = sides === 66 ? d66Values(roll.values, count) : roll.values;
  if (values.length !== count) return null;
  const bodies: Body[] = [];
  for (const value of values) {
    const own = bodiesOf(sides, value);
    if (!own) return null;
    bodies.push(...own);
  }
  // the tray's evaluate reads its notation's groups: a D66 is one group of d6 over two waves
  const type = bodies[0].type;
  const dieCount = bodies.length;
  const sign = modifier > 0 ? `+${modifier}` : modifier < 0 ? String(modifier) : "";
  const total = values.reduce((sum, value) => sum + value, 0) + modifier;
  // tens first, then units: every tens die in the first wave, every units die in the second
  bodies.sort((a, b) => a.wave - b.wave);
  return {
    notation: `${term(dieCount, type)}${sign}`,
    bodies,
    modifier,
    values,
    total,
    die: `D${sides}`,
    count,
  };
}

/**
 * The readout under the dice: the total large, then the dice with each value when there is more
 * than one or a modifier ("2D6+1 · 3, 5"), then whose and what for ("Anna · Rout test").
 */
export function readoutLines(plan: RollPlan, roll: Pick<ShownRoll, "dice" | "who" | "reason">) {
  const dice = roll.dice.trim().toUpperCase();
  const listed = plan.count > 1 || plan.modifier !== 0;
  const detail = listed ? `${dice} · ${plan.values.join(", ")}` : dice;
  const who = [roll.who, roll.reason?.trim()].filter(Boolean).join(" · ");
  return [String(plan.total), detail, who] as const;
}

export type Renderer = "webgl" | "css" | "numbers";

/**
 * How a roll is drawn: the WebGL tray where the browser has WebGL2 and the tray hasn't failed, our
 * CSS dice where it hasn't any (or the tray found it couldn't draw), and the numbers alone once a
 * tray lost its context (iOS under memory pressure), so a lost GPU never breaks the roller.
 */
export function chooseRenderer(device: {
  webgl2: boolean;
  tray: "untried" | "ready" | "unsupported" | "lost";
}): Renderer {
  if (device.tray === "lost") return "numbers";
  if (!device.webgl2 || device.tray === "unsupported") return "css";
  return "webgl";
}

/**
 * The labels the tray prints where ours differ from its own: a D3's marked cube. A D10 keeps the
 * tray's own faces (0 for 10, as a real one; its 6 and 9 underlined, which custom labels would lose).
 */
export const TRAY_LABELS = { dF: ["1", "2", "3"] } as const;
