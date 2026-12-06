import type { SigilArt } from "../sigil-art";

/** The Arms sigils: arms and strongholds, our own drawings on a 100 x 100 box (`sigil-art.ts`). */
export const ARMS = {
  hammer: {
    name: "Hammer",
    words: "sigmar warhammer",
    paths: [{ d: "M14 14H64L88 25 64 36H55V82h5v9H40v-9h5V36H14Z" }],
  },
  crossed_swords: {
    name: "Crossed swords",
    words: "blades duel mercenary",
    paths: [
      {
        d: "M83.4 10.2L80.7 23.5L46 64.9L56.3 73.6L51.8 78.9L40.3 69.3L30.7 80.8L33.8 83.4L27.3 91L13.5 79.5L20 71.8L23 74.4L32.7 62.9L21.2 53.2L25.7 47.9L36 56.5L70.7 15.2Z",
      },
      {
        d: "M16.6 10.2L29.3 15.2L64 56.5L74.3 47.9L78.8 53.2L67.3 62.9L77 74.4L80 71.8L86.5 79.5L72.7 91L66.2 83.4L69.3 80.8L59.7 69.3L48.2 78.9L43.7 73.6L54 64.9L19.3 23.5Z",
      },
    ],
  },
  axe: {
    name: "Axe",
    words: "dwarf battleaxe",
    paths: [
      { d: "M46 10h8v82h-8Z" },
      { d: "M54 18C72 12 88 24 92 42 88 60 72 70 54 64Z" },
      { d: "M46 24C36 22 28 28 26 36 32 34 40 36 46 40Z" },
    ],
  },
  spear: {
    name: "Spear",
    words: "lance pike",
    paths: [
      { d: "M46 34h8v60h-8Z" },
      { d: "M50 2C62 16 64 28 58 38H42C36 28 38 16 50 2Z" },
      { d: "M34 38h32v7H34Z" },
    ],
  },
  shield: {
    name: "Shield",
    words: "heater guard",
    paths: [
      {
        d: "M16 10H84V46C84 70 68 84 50 94 32 84 16 70 16 46ZM23 17H77V46C77 66 64 78 50 86 36 78 23 66 23 46Z",
        evenodd: true,
      },
      { d: "M30 24H70V46C70 62 60 72 50 78 40 72 30 62 30 46Z" },
    ],
  },
  crown: {
    name: "Crown",
    words: "king noble",
    paths: [
      { d: "M14 80 10 30 30 52 50 20 70 52 90 30 86 80Z" },
      { d: "M14 84H86V92H14Z" },
      { d: "M4 26a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" },
      { d: "M44 15a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" },
      { d: "M84 26a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" },
    ],
  },
  tower: {
    name: "Tower",
    words: "keep watch",
    paths: [
      {
        d: "M26 88V40h-6V18h10v8h8v-8h10v8h8v-8h10v8h8v-8h10v22h-6v48ZM44 88V68a6 6 0 0 1 12 0v20ZM46 44h8v12h-8Z",
        evenodd: true,
      },
    ],
  },
  castle: {
    name: "Castle",
    words: "fortress walls",
    paths: [
      {
        d: "M6 92L6 18L14 18L14 26L20 26L20 18L28 18L28 40L36 40L36 34L44 34L44 40L56 40L56 34L64 34L64 40L72 40L72 18L80 18L80 26L86 26L86 18L94 18L94 92ZM40 92V72A10 10 0 0 1 60 72V92ZM14 40h6v10h-6ZM80 40h6v10h-6Z",
        evenodd: true,
      },
    ],
  },
  key: {
    name: "Key",
    words: "lock door",
    paths: [
      {
        d: "M32 24a18 18 0 1 0 36 0a18 18 0 1 0 -36 0ZM42 24a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z",
        evenodd: true,
      },
      { d: "M46 40h8v52h-8Z" },
      { d: "M54 70h14v7H54ZM54 82h10v7H54Z" },
    ],
  },
  anchor: {
    name: "Anchor",
    words: "sea marienburg ship",
    paths: [
      {
        d: "M41 14a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM46 14a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
        evenodd: true,
      },
      { d: "M50 22V88", stroke: 8 },
      { d: "M30 34H70", stroke: 7 },
      { d: "M16 62C18 80 34 90 50 90 66 90 82 80 84 62", stroke: 7 },
      { d: "M8 66 16 52 24 66Z" },
      { d: "M76 66 84 52 92 66Z" },
    ],
  },
  ships_wheel: {
    name: "Ship's wheel",
    words: "helm sea sail",
    paths: [
      {
        d: "M20 50a30 30 0 1 0 60 0a30 30 0 1 0 -60 0ZM27 50a23 23 0 1 0 46 0a23 23 0 1 0 -46 0Z",
        evenodd: true,
      },
      { d: "M41 50a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" },
      {
        d: "M59 50L90 50M56.4 56.4L78.3 78.3M50 59L50 90M43.6 56.4L21.7 78.3M41 50L10 50M43.6 43.6L21.7 21.7M50 41L50 10M56.4 43.6L78.3 21.7",
        stroke: 5,
      },
      { d: "M87 50a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M74.7 79.7a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M45 92a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M15.3 79.7a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M3 50a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M15.3 20.3a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M45 8a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
      { d: "M74.7 20.3a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z" },
    ],
  },
} as const satisfies Record<string, SigilArt>;
