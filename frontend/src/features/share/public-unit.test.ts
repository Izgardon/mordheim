import { describe, expect, it } from "vitest";

import { publicFacts, publicKit, publicXp, type PublicEntry } from "./public-unit";
import type { PublicGroup, PublicHero, PublicItem } from "./types";

const item = (id: number, name: string): PublicItem =>
  ({ id, name, material_name: name, type: "Weapon", subtype: "Melee", rules: [] }) as PublicItem;

const hero = {
  name: "Vrask",
  unit_type: "Eshin Sorcerer",
  race_name: "Skaven",
  xp: 12.5,
  large: false,
  fighter_key: "sorcerer",
  is_leader: false,
  caster: "Wizard",
  items: [item(1, "Sword"), item(2, "Dagger"), item(2, "Dagger")],
} as unknown as PublicHero;

describe("a shared warband's unit", () => {
  it("counts his kit by the names his list gives it", () => {
    const kit = publicKit({ kind: "hero", unit: hero }, { sorcerer: { "2": "Fang" } });
    expect(kit.line).toBe("Sword, Fang (Dagger) ×2");
    expect(kit.items.map((entry) => entry.label)).toEqual(["Sword", "Fang (Dagger)"]);
  });

  it("says what he is and his XP", () => {
    const entry: PublicEntry = { kind: "hero", unit: hero };
    expect(publicFacts(entry)).toEqual(["Skaven", "Wizard"]);
    expect(publicXp(entry)).toBe("XP 12½");
  });

  it("gives a creature group no XP", () => {
    const rats = {
      name: "Giant Rats",
      xp: 0,
      beast_kind: "creature",
      items: [],
    } as unknown as PublicGroup;
    expect(publicXp({ kind: "henchmen_group", unit: rats })).toBeNull();
  });
});
