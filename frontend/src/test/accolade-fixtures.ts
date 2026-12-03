import type { Accolade, UnitAccolade } from "@/features/accolades/types";

/** A slice of the server's registry (apps/accolades/rules.py), in its order. */
export const ACCOLADE_REGISTRY: Accolade[] = [
  ["first_blood", "First Blood", "bronze", "kills", "GiBloodySword", "battle"],
  ["rampage", "Rampage", "silver", "kills", "GiSwordsPower", "battle"],
  ["massacre", "Massacre", "gold", "kills", "GiTripleSkulls", "battle"],
  ["sharpshooter", "Sharpshooter", "silver", "shooting", "GiArcheryTarget", "battle"],
  ["battlemage", "Battlemage", "gold", "magic", "GiFireball", "battle"],
  ["giant_slayer", "Giant Slayer", "silver", "kills", "GiGiant", "battle"],
  ["kingslayer", "Kingslayer", "silver", "kills", "GiCrownedSkull", "battle"],
  ["seasoned", "Seasoned", "bronze", "endurance", "GiCheckedShield", "campaign"],
  ["veteran", "Veteran", "gold", "endurance", "GiBattleGear", "campaign"],
  ["gilded", "Gilded", "gold", "coin", "GiOpenTreasureChest", "campaign"],
].map(([code, name, tier, theme, icon, group]) => ({
  code,
  name,
  line: `${name}'s line.`,
  tier,
  theme,
  icon,
  group,
})) as Accolade[];

/** An accolade he holds, earned at these battles (by number; 0: none). */
export function held(code: string, ...battles: number[]): UnitAccolade {
  const times = battles.length ? battles : [0];
  return {
    code,
    count: times.length,
    earned: times.map((number) => ({
      battle_id: number ? 30 + number : null,
      battle_number: number || null,
      at: `2026-12-0${Math.min(number || 1, 9)}T12:00:00Z`,
    })),
  };
}
