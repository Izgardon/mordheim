/** An accolade as the server's registry words it (`GET accolades/`, apps/accolades/rules.py). */
export type Accolade = {
  code: string;
  name: string;
  /** What earns it, in the server's words. */
  line: string;
  /** Kept as data; battle and campaign accolades are drawn alike (William, 3 Dec 2026). */
  group: "battle" | "campaign";
  /** The medal's metal. */
  tier: AccoladeTier;
  /** What it is for: its ribbon's colour. */
  theme: AccoladeTheme;
  /** A react-icons/gi name (`accolade-icons.ts`). */
  icon: string;
};

export type AccoladeTier = "bronze" | "silver" | "gold";
export type AccoladeTheme = "kills" | "shooting" | "magic" | "endurance" | "coin";

/** One time he earned it: the battle (null for none) and when. */
export type AccoladeEarned = {
  battle_id: number | null;
  battle_number: number | null;
  at: string;
};

/** An accolade a unit holds, as his payload carries it (gold first, the server's order). */
export type UnitAccolade = {
  code: string;
  count: number;
  earned: AccoladeEarned[];
};
