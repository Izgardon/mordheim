import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { formatFee } from "@/features/hirelings/fees";
import type { Item } from "@/features/items/types/item-types";

import { spellDifficulty } from "../roster/advance/advance-table";
import { spellSections } from "../roster/spell-sections";
import { pendingPicksText } from "../roster/UnitPendingPicks";
import {
  boxRows,
  formatXp,
  isBloodPacted,
  isGroup,
  xpInfo,
  type RosterUnit,
} from "../roster/unit-view";

/** A priest's spells are prayers, as his card names his picks (one knowing none yet reads as a spell). */
const prays = ({ unit }: RosterUnit) => "caster" in unit && unit.caster === "Priest";

/** One labelled line of a unit on the printed roster ("Kit: Sword, Dagger ×2"). */
export type PrintLine = { label: string; text: string };

/** Names in order, a repeat counted on the first ("Dagger ×2"). */
export function counted(names: string[]) {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
}

/**
 * What a unit carries and knows, as lines for paper: his kit (a group's is each member's), skills,
 * spells or prayers with their difficulty, his rules and his injuries apart, the picks still to
 * make, and a hired sword's upkeep. Lines with nothing are left out.
 */
export function printLines(entry: RosterUnit, itemName: (item: Item) => string): PrintLine[] {
  const lists = boxRows(entry);
  const injuries = lists.specials.filter((special) => special.category === "injury");
  const rules = lists.specials.filter((special) => special.category !== "injury");
  const spells = spellSections(lists.spells, 0, false).map((section) => ({
    label: section.label,
    text: section.spells
      .map((spell) => {
        const difficulty = spellDifficulty(spell.dc, spell.dc_change);
        return difficulty ? `${spell.name} (${difficulty})` : spell.name;
      })
      .join(", "),
  }));
  const lines: PrintLine[] = [
    { label: isGroup(entry) ? "Kit, each" : "Kit", text: counted(lists.items.map(itemName)) },
    { label: "Skills", text: lists.skills.map((skill) => skill.name).join(", ") },
    ...spells,
    { label: "Rules", text: rules.map((special) => special.name).join(", ") },
    { label: "Injuries", text: counted(injuries.map((special) => special.name)) },
    { label: "To choose", text: pendingPicksText(entry, prays(entry)) ?? "" },
  ];
  if (entry.kind === "hireling" && !isBloodPacted(entry))
    lines.push({ label: "Upkeep", text: formatFee(entry.unit.upkeep_fee) });
  return lines.filter((line) => line.text);
}

/**
 * His experience for paper: "XP 26 · next advance at 28", and the advances waiting to be rolled;
 * null for a creature group, which gains none.
 */
export function printXp(entry: RosterUnit, campaign: CampaignSummary | null) {
  const xp = xpInfo(entry, campaign);
  if (!xp) return null;
  const waiting = entry.unit.level_up ?? 0;
  return [
    `XP ${formatXp(xp.xp)}`,
    xp.next === null ? "" : `next advance at ${xp.next}`,
    waiting ? `${waiting} ${waiting === 1 ? "advance" : "advances"} to roll` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
