import { statShown, type WrittenStats } from "@/features/catalogue/utils/statblock";
import {
  UNIT_FIELD,
  statOf,
  type StatCode,
} from "@/features/warbands/components/roster/advance/advance-table";

/**
 * The profile an Experience row's stat advances start from: the unit's (a group's) stats on its
 * sheet, as the books write them, and his race's maximum profile (null: none known). `applied`:
 * the step is locked in, so the sheet already holds this battle's advances.
 */
export type XpStats = {
  values: object;
  written?: WrittenStats;
  max: object | null;
  applied: boolean;
};

const STATS = new Set<string>(Object.keys(UNIT_FIELD));

/**
 * A characteristic advance read as the stat going from and to (William, 7 Dec 2026: "if a unit
 * gets a stat increase can we see what its going from and to"): "3" → "4", "1(2)" → "2(2)", each
 * earlier advance of the same stat in this battle counted in, and whether it goes past his race's
 * maximum (a warning: it still applies). Null for a skill, the lad's got talent, a D6 still to roll
 * or a stat with no number.
 */
export function statGain(
  stats: XpStats | null,
  advances: { id: string }[],
  index: number
): { from: string; to: string; overMax: boolean } | null {
  const id = advances[index]?.id;
  if (!stats || !id || !STATS.has(id)) return null;
  const stat = id as StatCode;
  const held = statOf(stats.values, stat);
  if (held === null) return null;
  const same = (entries: { id: string }[]) => entries.filter((entry) => entry.id === id).length;
  const before = same(advances.slice(0, index));
  const from = (stats.applied ? held - same(advances) : held) + before;
  const max = statOf(stats.max, stat);
  const written = stats.written?.[UNIT_FIELD[stat]];
  return {
    from: String(statShown(from, written)),
    to: String(statShown(from + 1, written)),
    overMax: max !== null && from + 1 > max,
  };
}
