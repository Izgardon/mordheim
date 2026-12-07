import type { BoxTileKind } from "@/components/ui/box-tile";
import type { UnitMarker } from "@/components/ui/game-icons";
import type { StatKey } from "@/components/ui/stat-strip";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { STAT_FIELDS, statShown } from "@/features/catalogue/utils/statblock";
import { itemKind } from "@/features/items/item-kind";
import type { Item } from "@/features/items/types/item-types";

import { getHeroLevelInfo } from "../heroes/utils/hero-level";
import {
  DEFAULT_HENCHMEN_LEVEL_THRESHOLDS,
  DEFAULT_HERO_LEVEL_THRESHOLDS,
  normalizeThresholdList,
} from "../../utils/level-thresholds";
import { isCreatureGroup } from "../../utils/companions";
import type { Unit, UnitKindKey, UnitListKey } from "../../types/units";
import type { HenchmenGroup } from "../../types/warband-types";

/** A unit on the roster with its kind, so one card serves heroes, groups and hired swords. */
export type RosterUnit =
  | { kind: "hero"; unit: Unit<"hero"> }
  | { kind: "henchmen_group"; unit: Unit<"henchmen_group"> }
  | { kind: "hireling"; unit: Unit<"hireling"> };

export const LIST_KEY: Record<UnitKindKey, UnitListKey> = {
  hero: "heroes",
  henchmen_group: "henchmenGroups",
  hireling: "hirelings",
};

export const unitKey = ({ kind, unit }: RosterUnit) => `${kind}-${unit.id}`;

/** A card's DOM id, which a `?unit=` link scrolls to. */
export const unitDomId = (entry: RosterUnit) => `unit-${unitKey(entry)}`;

const KIND_WORD: Record<RosterUnit["kind"], string> = {
  hero: "Hero",
  henchmen_group: "Henchmen",
  hireling: "Hired sword",
};

/**
 * A roster card's metal by what it is (William, 7 Dec 2026: "make the unit cards clearer between
 * heroes, hench and hired swords", then "go with A and 1"): heroes polished brass, henchmen dark
 * steel, hired swords copper, a dramatis persona silver, apart from the hired swords he is hired
 * beside. forge.css reads it (`data-kind-metal`) for the card's rivets and corner plates.
 */
export type KindMetal = "brass" | "steel" | "copper" | "silver";

export function kindMetal(entry: RosterUnit): KindMetal {
  if (entry.kind === "hero") return "brass";
  if (entry.kind === "henchmen_group") return "steel";
  return entry.unit.kind === "dramatis_persona" ? "silver" : "copper";
}

/** Each metal's classes: its letters (marker, type line), its left edge and its open card's rim. */
const METAL: Record<KindMetal, { text: string; edge: string; rim: string }> = {
  brass: { text: "text-metal-brass", edge: "border-l-edge-brass", rim: "border-rim-brass" },
  steel: { text: "text-metal-steel", edge: "border-l-edge-steel", rim: "border-rim-steel" },
  copper: { text: "text-metal-copper", edge: "border-l-edge-copper", rim: "border-rim-copper" },
  silver: { text: "text-metal-silver", edge: "border-l-edge-silver", rim: "border-rim-silver" },
};

/** The letters of a card's marker and type line, in its kind's metal. */
export const kindText = (entry: RosterUnit) => METAL[kindMetal(entry)].text;

/** A blood-pacted hired sword: no upkeep asked, and outside the hired-sword cap (the server's rule). */
export const isBloodPacted = (entry: RosterUnit) =>
  entry.kind === "hireling" && Boolean(entry.unit.blood_pacted);

/**
 * A card's edges in its kind's metal: a 3 px edge down its left, and open, its rim; a blood-pacted
 * hired sword's closed card keeps old blood along its top (William, 29 Nov 2026: "sounds good" to
 * a blood drop and a dark red edge).
 */
export function unitEdge(entry: RosterUnit, open = false) {
  const metal = METAL[kindMetal(entry)];
  const top = !open && isBloodPacted(entry) ? "border-t-edge-blood" : null;
  // the rim first: cn() lets a later border colour win over the left edge's
  return [open ? metal.rim : null, "border-l-[3px]", metal.edge, top].filter(Boolean).join(" ");
}

/** A card whose name sits on a warm brass band: a hero's. */
export const nameBanded = (entry: RosterUnit) => kindMetal(entry) === "brass";

/** A card that carries a wax seal: a hired sword's (copper) or a dramatis persona's (silver). */
export const sealMetal = (entry: RosterUnit) => {
  const metal = kindMetal(entry);
  return metal === "copper" || metal === "silver" ? metal : null;
};

/**
 * The game icon before a card's name: the leader's crown, a hero's helmet, a group, a hired sword
 * (a blood drop when he is pacted).
 */
export function unitMarker(entry: RosterUnit): UnitMarker {
  if (entry.kind === "henchmen_group") {
    if (entry.unit.is_animal) return "animal";
    const ranged = entry.unit.items.some((item) =>
      ["missile", "blackpowder"].includes(itemKind(item))
    );
    return ranged ? "henchmen_ranged" : "henchmen";
  }
  if (entry.kind === "hireling") return isBloodPacted(entry) ? "blood_pact" : "hired";
  if (entry.unit.is_leader) return "leader";
  // a hero who casts shows what kind of caster he is; the leader keeps his crown
  if (entry.unit.caster === "Priest") return "priest";
  if (entry.unit.caster === "Wizard") return "wizard";
  return "hero";
}

/**
 * The line under a card's name: its type, or what it is when the type is the name already (a
 * dramatis persona hired as himself), so the card never prints it twice.
 */
export function unitTypeLine(entry: RosterUnit) {
  const type = entry.unit.unit_type?.trim() ?? "";
  if (type.toLowerCase() !== entry.unit.name.toLowerCase()) return type;
  if (entry.kind === "hireling" && entry.unit.kind === "dramatis_persona")
    return "Dramatis persona";
  return KIND_WORD[entry.kind];
}

export const isGroup = (
  entry: RosterUnit
): entry is { kind: "henchmen_group"; unit: HenchmenGroup } => entry.kind === "henchmen_group";

export const isCreature = (entry: RosterUnit) => isGroup(entry) && isCreatureGroup(entry.unit);

/**
 * Whether the card offers his loadout (the closed card's Loadout, the open card's Add item). A
 * creature group carries none, and a hired sword keeps the kit he came with (William, 21 Nov 2026):
 * his Edit form still adds and takes away.
 */
export const buysItems = (entry: RosterUnit) => entry.kind !== "hireling" && !isCreature(entry);

export const liveMembers = (group: HenchmenGroup) =>
  group.henchmen.filter((member) => !member.dead);

/**
 * The profile for the stat strip: a written stat as the book writes it ("2(2)", "D6"), and M as the
 * ridden mount makes it (then highlighted). Sv is the unit's own: mounting and armour write it.
 */
export function statValues({ unit }: RosterUnit) {
  const effective = unit.effective_stats;
  const save = unit.armour_save;
  const written = unit.written_stats ?? {};
  const values: Partial<Record<StatKey, string | number>> = { Sv: save ? `${save}+` : "–" };
  for (const { key, label } of STAT_FIELDS) values[label] = statShown(unit[key], written[key]);
  if (effective?.movement !== undefined && effective.movement !== null)
    values.M = effective.movement;
  const highlighted: StatKey[] = unit.mount ? ["M"] : [];
  return { values, highlighted };
}

/** The kind's XP table in the campaign (the XP each advance comes at), cleaned as the level info reads it. */
export const xpTable = (kind: UnitKindKey, campaign: CampaignSummary | null) => {
  // hired swords fall back to the henchmen table with henchmen groups (William, 12 Nov 2026)
  const fallback =
    kind === "hero" ? DEFAULT_HERO_LEVEL_THRESHOLDS : DEFAULT_HENCHMEN_LEVEL_THRESHOLDS;
  const table =
    kind === "henchmen_group"
      ? campaign?.henchmen_level_thresholds
      : kind === "hireling"
        ? campaign?.hired_sword_level_thresholds
        : campaign?.hero_level_thresholds;
  return normalizeThresholdList(table, fallback);
};

/** XP as the card shows it: half a point is "½" (a half-rate unit keeps fractions), "12½". */
export function formatXp(xp: number) {
  const whole = Math.floor(xp);
  const half = xp - whole >= 0.5;
  return half ? `${whole || ""}½` : String(whole);
}

/** XP against the next threshold: "XP 24 / 28", the bar's share, and whether an advance waits. */
export function xpInfo(entry: RosterUnit, campaign: CampaignSummary | null) {
  if (isCreature(entry)) return null;
  const xp = Number(entry.unit.xp ?? 0);
  const thresholds = xpTable(entry.kind, campaign);
  const info = getHeroLevelInfo(xp, thresholds);
  const next = info.nextLevelAt;
  const span = next === null ? 1 : next - info.currentLevelAt;
  return {
    xp,
    next,
    text: next === null ? `XP ${formatXp(xp)}` : `XP ${formatXp(xp)} / ${next}`,
    share: next === null ? 1 : Math.min(1, (xp - info.currentLevelAt) / span),
    advanceReady: (entry.unit.level_up ?? 0) > 0,
    thresholds,
  };
}

const BEASTS = new Set(["mount", "creature", "pet"]);

/** An item's box: a mount, creature or pet stands out (William, 25 Nov 2026), any other item is an item. */
export const itemBoxKind = (item: Item): BoxTileKind =>
  BEASTS.has(itemKind(item)) ? "beast" : "item";

/** The open card's rows of boxes: items, skills, specials (his injuries among them) and spells. */
export function boxRows(entry: RosterUnit) {
  const { unit } = entry;
  const spells = "spells" in unit ? (unit.spells ?? []) : [];
  return {
    items: isCreature(entry) ? [] : unit.items,
    skills: unit.skills ?? [],
    specials: unit.specials ?? [],
    spells,
  };
}

/** A list a pick made later goes into: an advance's "Skill to choose" (spell, special). */
export type PendingList = "skills" | "spells" | "specials";

const PENDING_FIELD = {
  skills: "pending_skills",
  spells: "pending_spells",
  specials: "pending_specials",
} as const;

/** How many picks an advance left to make later on the unit's `list` (heroes and hired swords). */
export function pendingPicks({ unit }: RosterUnit, list: PendingList) {
  return (
    (unit as Partial<Record<(typeof PENDING_FIELD)[PendingList], number>>)[PENDING_FIELD[list]] ?? 0
  );
}

/** The lists a unit has picks waiting on, in his card's order, with how many (a group: none). */
export function waitingPicks(entry: RosterUnit) {
  return (["skills", "spells", "specials"] as const)
    .map((list) => ({ list, count: pendingPicks(entry, list) }))
    .filter((pick) => pick.count > 0);
}
