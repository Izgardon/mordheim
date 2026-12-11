import type {
  BattleRosterCompanion,
  BattleRosterCompanionFields,
  BattleRosterItemRoll,
  BattleRosterRangedShot,
} from "@/features/battles/types/battle-types";
import type { BattleWarning } from "@/features/battles/utils/battle-warnings";
import type { WrittenStats } from "@/features/catalogue/utils/statblock";
import type { Fee } from "@/features/hirelings/fees";

export type NumericStatKey =
  | "movement"
  | "weapon_skill"
  | "ballistic_skill"
  | "strength"
  | "toughness"
  | "wounds"
  | "initiative"
  | "attacks"
  | "leadership"
  | "armour_save";

export type StatKey = NumericStatKey;

export type UnitStats = Record<NumericStatKey, number | null>;
export type DraftUnitStats = Record<NumericStatKey, string>;

export type UnitSingleUseItem = {
  id: number;
  name: string;
  quantity: number;
  description?: string;
};

export type UnitDetailEntry = {
  id: number;
  name: string;
  /** A skill's or special's pre-battle roll ("D6") and what it does (left out when it has none). */
  prebattleRoll?: string;
  prebattleText?: string;
};

export type UnitSpellDetailEntry = UnitDetailEntry & {
  dc?: string | number | null;
};

export type UnitItemEntry = UnitDetailEntry & {
  count: number;
  singleUse: boolean;
  /** Its rules with a pre-battle roll, shared or its own (left out when none has one). */
  prebattleRolls?: BattleRosterItemRoll[];
  /** A Ranged or Blackpowder weapon's shot (left out for any other item). */
  ranged?: BattleRosterRangedShot;
};

export type PrebattleUnit = BattleRosterCompanionFields & {
  key: string;
  id: number | string;
  kind: "hero" | "hireling" | "henchman" | "custom" | "bestiary" | "pet";
  /** A pet fighting as its own model: its owner's unit key, or `group:<id>`. */
  ownerKey?: string;
  displayName: string;
  unitType: string;
  /** How many more games it misses, and why (`BattleRosterMissingFields`). */
  missingGames?: number;
  missingReason?: string;
  /** A henchman whose kit went to the stash: left out at first, and why (henchmen loadouts). */
  outReason?: string | null;
  /** A henchman: the loadout rows he lacks, which he starts without. */
  gaps?: { rowId: number; itemId: number; name: string; reason: string }[];
  stats: UnitStats;
  /** Stats written as the book prints them ("1(2)", "D6"), by field: a stat without a number is null in `stats`. */
  writtenStats?: WrittenStats;
  /** His upkeep (structured fee). */
  upkeepFee?: Fee;
  singleUseItems?: UnitSingleUseItem[];
  items?: UnitItemEntry[];
  skills?: UnitDetailEntry[];
  /** A hero's or hired sword's skill groups: a skill shows under the first that holds it. */
  skillAccess?: string[];
  spells?: UnitSpellDetailEntry[];
  specials?: UnitDetailEntry[];
  rating?: number;
  noLevelUps?: boolean;
  /** Hirelings: what it is, the injury table it rolls on, how long it stays, what it is paid in. */
  hirelingKind?: "hired_sword" | "dramatis_persona";
  injuryTable?: "henchman" | "hero";
  stays?: "always" | "one_battle";
  paymentNote?: string;
};

export type HenchmenGroupRoster = {
  id: number;
  name: string;
  unitType: string;
  /** A group recruited from a creature: its beast (null otherwise). */
  sourceBeastId?: number | null;
  beastKind?: "mount" | "pet" | "creature" | null;
  /** The group's own pets (a keyed one fights as its own model, step 5). */
  pets?: BattleRosterCompanion[];
  /**
   * A mounted group's mount warnings (the warband page's): every member carries the same gear, so
   * a group short of mounts, or on more than one kind, is noted in prebattle. Never a block.
   */
  mountWarnings?: BattleWarning[];
  members: PrebattleUnit[];
};

export type ParticipantRoster = {
  heroes: PrebattleUnit[];
  hirelings: PrebattleUnit[];
  henchmenGroups: HenchmenGroupRoster[];
  /** Its pets with a profile, as models next to their owners (step 5; built from the roster). */
  petModels?: PrebattleUnit[];
};

export type UnitOverride = {
  stats: Partial<UnitStats>;
};

export type StatField = { key: StatKey; label: string; input: "number" | "text" };

export const STAT_FIELDS: StatField[] = [
  { key: "movement", label: "M", input: "number" },
  { key: "weapon_skill", label: "WS", input: "number" },
  { key: "ballistic_skill", label: "BS", input: "number" },
  { key: "strength", label: "S", input: "number" },
  { key: "toughness", label: "T", input: "number" },
  { key: "wounds", label: "W", input: "number" },
  { key: "initiative", label: "I", input: "number" },
  { key: "attacks", label: "A", input: "number" },
  { key: "leadership", label: "Ld", input: "number" },
  { key: "armour_save", label: "AS", input: "number" },
];

/** A battle's ten stat boxes (Edit stats, a temporary unit): "Sv" reads better than "AS". */
export const BATTLE_STAT_BOXES = STAT_FIELDS.map(({ key, label }) => ({
  key,
  label: key === "armour_save" ? "Sv" : label,
}));

export const DEFAULT_STATS: UnitStats = {
  movement: 0,
  weapon_skill: 0,
  ballistic_skill: 0,
  strength: 0,
  toughness: 0,
  wounds: 0,
  initiative: 0,
  attacks: 0,
  leadership: 0,
  armour_save: null,
};

export type CustomUnitDraft = {
  name: string;
  unitType: string;
  rating: string;
  stats: DraftUnitStats;
};

export const DEFAULT_CUSTOM_UNIT_DRAFT: CustomUnitDraft = {
  name: "",
  unitType: "",
  rating: "",
  stats: {
    movement: "",
    weapon_skill: "",
    ballistic_skill: "",
    strength: "",
    toughness: "",
    wounds: "",
    initiative: "",
    attacks: "",
    leadership: "",
    armour_save: "",
  },
};
