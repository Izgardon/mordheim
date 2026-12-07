import { BANNER_ART } from "./banner-art";
import { sigilColour } from "./colours";
import type { SigilEntry } from "./sigil-entry";
import { ARMS } from "./sigils/arms";
import { BEASTS } from "./sigils/beasts";
import { DEATH } from "./sigils/death";
import { FAITH } from "./sigils/faith";
import { NATURE } from "./sigils/nature";

/**
 * A warband's heraldry (William, 6 Dec 2026: "a warband choosing their colour and their icon and
 * banner", then "a lot more options for icons, maybe dual colours between icon and background and
 * then even more flag shapes"): the shape of its banner and the sigil on it, the choices of
 * `apps/warbands/heraldry.py`, blank until its player raises one. The banner's field is its dice
 * colour; the sigil has its own (blank: bone).
 */
export type BannerShape = keyof typeof BANNER_ART;
const SIGIL_TABLE = { ...BEASTS, ...DEATH, ...ARMS, ...FAITH, ...NATURE };
export type SigilName = keyof typeof SIGIL_TABLE;

export const BANNER_SHAPES = (Object.keys(BANNER_ART) as BannerShape[]).map((key) => ({
  key,
  name: BANNER_ART[key].name,
}));

export type SigilOption = { key: SigilName; name: string; words: string };
const options = (table: Record<string, SigilEntry>) =>
  Object.entries(table).map(([key, entry]) => ({
    key: key as SigilName,
    name: entry.name,
    words: entry.words,
  }));

/** The picker's themes, in order. */
export const SIGIL_GROUPS: { name: string; sigils: SigilOption[] }[] = [
  { name: "Beasts", sigils: options(BEASTS) },
  { name: "Death", sigils: options(DEATH) },
  { name: "Arms", sigils: options(ARMS) },
  { name: "Faith", sigils: options(FAITH) },
  { name: "Nature", sigils: options(NATURE) },
];
export const SIGILS: SigilOption[] = SIGIL_GROUPS.flatMap((group) => group.sigils);
/** The Game Icons component that draws a sigil. */
export const sigilIcon = (sigil: SigilName) => SIGIL_TABLE[sigil].icon;

export const isBannerShape = (value: unknown): value is BannerShape =>
  typeof value === "string" && Object.hasOwn(BANNER_ART, value);
export const isSigil = (value: unknown): value is SigilName =>
  typeof value === "string" && Object.hasOwn(SIGIL_TABLE, value);

export type Heraldry = { shape: BannerShape; sigil: SigilName | null; sigilColour: string };
type HeraldryFields = { banner?: string; sigil?: string; sigil_color?: string };

/** The banner a warband has raised, or null while it has none. */
export function heraldryOf(warband: HeraldryFields): Heraldry | null {
  if (!isBannerShape(warband.banner)) return null;
  return {
    shape: warband.banner,
    sigil: isSigil(warband.sigil) ? warband.sigil : null,
    sigilColour: sigilColour(warband.sigil_color),
  };
}
