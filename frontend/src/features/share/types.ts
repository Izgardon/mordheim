import type { Item } from "@/features/items/types/item-types";
import type { Skill } from "@/features/skills/types/skill-types";
import type { Special } from "@/features/special/types/special-types";
import type { Spell } from "@/features/spells/types/spell-types";
import type { WarbandTemplate } from "@/features/warband-templates/types/template-types";
import type {
  HenchmenGroup,
  WarbandHero,
  WarbandHireling,
} from "@/features/warbands/types/warband-types";
import type { BannerShape, SigilName } from "@/features/warbands/heraldry/heraldry";

/** An item as a shared page shows it: what it is and its rules, never its prices. */
export type PublicItem = Pick<
  Item,
  | "id"
  | "name"
  | "material_name"
  | "type"
  | "subtype"
  | "strength"
  | "range"
  | "save"
  | "single_use"
  | "beast_kind"
  | "rules"
>;

type Learnt = {
  items: PublicItem[];
  skills: Pick<Skill, "name" | "description">[];
  spells: Pick<Spell, "name" | "type" | "dc" | "dc_change" | "description" | "is_prayer">[];
  specials: Pick<Special, "name" | "type" | "kind" | "category" | "description">[];
};

type Profile =
  | "name"
  | "unit_type"
  | "race_name"
  | "xp"
  | "advances"
  | "large"
  | "movement"
  | "weapon_skill"
  | "ballistic_skill"
  | "strength"
  | "toughness"
  | "wounds"
  | "initiative"
  | "attacks"
  | "leadership"
  | "armour_save"
  | "written_stats"
  | "effective_stats";

export type PublicHero = Pick<WarbandHero, Profile | "fighter_key" | "is_leader" | "caster"> &
  Learnt;
export type PublicGroup = Pick<
  HenchmenGroup,
  | Profile
  | "fighter_key"
  | "max_size"
  | "no_level_ups"
  | "is_animal"
  | "beast_kind"
  | "source_beast_id"
> &
  Learnt & { henchmen: { name: string }[] };
export type PublicHireling = Pick<
  WarbandHireling,
  Profile | "kind" | "caster" | "no_level_ups" | "blood_pacted"
> &
  Learnt;

/**
 * A shared warband (`GET public/warbands/<code>/`): what its public page shows, read by anyone,
 * with nothing of its owner's, its workshop's or its ids.
 */
export type PublicWarband = {
  kind: "warband";
  share_code: string;
  name: string;
  warband_type: string | null;
  banner: BannerShape | "";
  sigil: SigilName | "";
  sigil_color: string;
  dice_color: string;
  cost: number;
  rating: number;
  unit_count: number;
  max_units: number | null;
  rules: { title: string; description: string }[];
  /** The list's own name for an item, by fighter key and item id ("Jambiya"). */
  item_names: Record<string, Record<string, string>>;
  heroes: PublicHero[];
  henchmen_groups: PublicGroup[];
  hirelings: PublicHireling[];
};

/** A shared warband list (`GET public/lists/<code>/`): the whole template, less its ids. */
export type PublicList = Omit<WarbandTemplate, "id" | "campaign_id"> & {
  kind: "list";
  share_code: string;
};
