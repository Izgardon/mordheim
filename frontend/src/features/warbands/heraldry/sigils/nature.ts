import {
  GiAcorn,
  GiCrystalGrowth,
  GiDeadWood,
  GiFleurDeLys,
  GiOak,
  GiPeaks,
  GiPineTree,
  GiRose,
  GiSpottedMushroom,
  GiWheat,
} from "react-icons/gi";

import type { SigilEntry } from "../sigil-entry";

/** The Nature sigils: flowers, trees, hills and wyrdstone, from Game Icons (`sigil-entry.ts`). */
export const NATURE = {
  rose: { name: "Rose", words: "flower", icon: GiRose },
  lily: { name: "Lily", words: "fleur-de-lis bretonnia", icon: GiFleurDeLys },
  tree: { name: "Tree", words: "oak forest", icon: GiOak },
  mountain: { name: "Mountain", words: "peak dwarf hills", icon: GiPeaks },
  wyrdstone: { name: "Wyrdstone", words: "shard crystal warpstone", icon: GiCrystalGrowth },
  toadstool: { name: "Toadstool", words: "mushroom fungus goblin madcap", icon: GiSpottedMushroom },
  dead_tree: { name: "Dead tree", words: "withered blasted haunted", icon: GiDeadWood },
  pine: { name: "Pine", words: "fir forest drakwald", icon: GiPineTree },
  wheat: { name: "Wheat", words: "sheaf harvest farm", icon: GiWheat },
  acorn: { name: "Acorn", words: "oak seed", icon: GiAcorn },
} as const satisfies Record<string, SigilEntry>;
