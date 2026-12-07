import {
  GiBeastEye,
  GiCoffin,
  GiCrossedBones,
  GiCrownedSkull,
  GiDaemonSkull,
  GiDeathSkull,
  GiDesertSkull,
  GiHourglass,
  GiPolarStar,
  GiReaperScythe,
  GiSkullCrossedBones,
  GiSuckeredTentacle,
} from "react-icons/gi";

import type { SigilEntry } from "../sigil-entry";

/** The Death sigils: skulls, bones and the marks of death and Chaos, from Game Icons (`sigil-entry.ts`). */
export const DEATH = {
  skull: { name: "Skull", words: "death undead", icon: GiDeathSkull },
  horned_skull: { name: "Horned skull", words: "chaos daemon beastmen", icon: GiDaemonSkull },
  crossed_bones: { name: "Crossed bones", words: "bones death", icon: GiCrossedBones },
  scythe: { name: "Scythe", words: "reaper morr harvest", icon: GiReaperScythe },
  hourglass: { name: "Hourglass", words: "time sand", icon: GiHourglass },
  chaos_star: { name: "Chaos star", words: "chaos eight arrows", icon: GiPolarStar },
  eye: { name: "Eye", words: "watcher seeing", icon: GiBeastEye },
  tentacle: { name: "Tentacle", words: "mutation chaos kraken", icon: GiSuckeredTentacle },
  crowned_skull: { name: "Crowned skull", words: "king undead vampire tomb", icon: GiCrownedSkull },
  skull_and_bones: {
    name: "Skull and crossbones",
    words: "pirate death sartosa",
    icon: GiSkullCrossedBones,
  },
  beast_skull: { name: "Beast skull", words: "horns bull desert", icon: GiDesertSkull },
  coffin: { name: "Coffin", words: "grave tomb undead", icon: GiCoffin },
} as const satisfies Record<string, SigilEntry>;
