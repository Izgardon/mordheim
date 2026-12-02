/** A unit's lines on the printed roster (William, 2 Dec 2026, feature idea 3). */
import { describe, expect, it } from "vitest";

import {
  dagger,
  makeHenchmenGroup,
  makeHero,
  makeSkill,
  makeSpecial,
  sword,
} from "@/test/warband-fixtures";

import { counted, printLines, printXp } from "./print-lines";

const name = (item: { name: string }) => item.name;

describe("the printed roster's lines", () => {
  it("counts repeats on the first", () => {
    expect(counted(["Dagger", "Sword", "Dagger"])).toBe("Dagger ×2, Sword");
  });

  it("lists his kit, skills, rules and injuries apart, his spells with their difficulty and picks to make", () => {
    const hero = makeHero({
      items: [sword, dagger, dagger],
      skills: [makeSkill({ name: "Step Aside" })],
      specials: [
        makeSpecial({ name: "Leader" }),
        makeSpecial({ id: 2, name: "Smashed Leg", category: "injury" }),
      ],
      spells: [
        { id: 3, name: "Fires of U'Zhul", dc: "7", dc_change: -1, is_prayer: false } as never,
      ],
      pending_skills: 1,
    });

    expect(printLines({ kind: "hero", unit: hero }, name)).toEqual([
      { label: "Kit", text: "Sword, Dagger ×2" },
      { label: "Skills", text: "Step Aside" },
      { label: "Spells", text: "Fires of U'Zhul (7 → 6)" },
      { label: "Rules", text: "Leader" },
      { label: "Injuries", text: "Smashed Leg" },
      { label: "To choose", text: "Skill to choose" },
    ]);
  });

  it("says a group's kit is each member's and leaves out what it has none of", () => {
    const group = makeHenchmenGroup({ items: [sword] });

    expect(printLines({ kind: "henchmen_group", unit: group }, name)).toEqual([
      { label: "Kit, each", text: "Sword" },
    ]);
  });

  it("names a priest's picks prayers", () => {
    const priest = makeHero({ caster: "Priest", pending_spells: 2 });

    expect(printLines({ kind: "hero", unit: priest }, name)).toEqual([
      { label: "To choose", text: "2 prayers to choose" },
    ]);
  });

  it("gives his XP, the next advance and any waiting to be rolled", () => {
    expect(printXp({ kind: "hero", unit: makeHero({ xp: 6, level_up: 1 }) }, null)).toBe(
      "XP 6 · next advance at 8 · 1 advance to roll"
    );
  });
});
