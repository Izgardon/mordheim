import {
  GiBookCover,
  GiChaliceDrops,
  GiCometSpark,
  GiFlame,
  GiHand,
  GiHearts,
  GiHeraldicSun,
  GiIronCross,
  GiJeweledChalice,
  GiMoon,
  GiScrollUnfurled,
  GiSevenPointedStar,
  GiWingedEmblem,
} from "react-icons/gi";

import type { SigilEntry } from "../sigil-entry";

/** The Faith sigils: holy things and the lights of the sky, from Game Icons (`sigil-entry.ts`). */
export const FAITH = {
  chalice: { name: "Chalice", words: "grail cup sigmar", icon: GiJeweledChalice },
  book: { name: "Book", words: "tome scripture lore", icon: GiBookCover },
  hand: { name: "Hand", words: "palm oath", icon: GiHand },
  heart: { name: "Heart", words: "love shallya", icon: GiHearts },
  sun: { name: "Sun", words: "day light", icon: GiHeraldicSun },
  moon: { name: "Moon", words: "crescent night mannslieb", icon: GiMoon },
  star: { name: "Star", words: "light", icon: GiSevenPointedStar },
  comet: { name: "Comet", words: "twin-tailed sigmar", icon: GiCometSpark },
  flame: { name: "Flame", words: "fire witch hunter", icon: GiFlame },
  iron_cross: { name: "Cross", words: "templar order holy", icon: GiIronCross },
  blood_chalice: {
    name: "Chalice of blood",
    words: "grail cup drop vampire",
    icon: GiChaliceDrops,
  },
  wings: { name: "Wings", words: "angel winged emblem", icon: GiWingedEmblem },
  scroll: { name: "Scroll", words: "oath parchment decree", icon: GiScrollUnfurled },
} as const satisfies Record<string, SigilEntry>;
