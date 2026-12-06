import type { SigilArt } from "../sigil-art";

/** The Beasts sigils: the beasts, most of them heads, our own drawings on a 100 x 100 box (`sigil-art.ts`). */
export const BEASTS = {
  eagle: {
    name: "Eagle",
    words: "bird empire",
    paths: [
      { d: "M39 21a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z" },
      { d: "M40 19 28 25l12 2Z" },
      { d: "M42 27c-6 6-5 22-1 34h18c4-12 5-28-1-34Z" },
      { d: "M43 34 5 20l7 9-9 2 11 7-8 4 13 4-6 5 28 2Z" },
      { d: "M57 34 95 20l-7 9 9 2-11 7 8 4-13 4 6 5-28 2Z" },
      { d: "M42 59 34 82l9-6 7 10 7-10 9 6-8-23Z" },
    ],
  },
  wolf: {
    name: "Wolf",
    words: "hound ulric middenheim",
    paths: [
      {
        d: "M22 10l14 22h28l14-22 4 30c4 8 6 16 6 22L64 92H36L12 62c0-6 2-14 6-22ZM34 50l10 6-10 2ZM66 50l-10 6 10 2ZM44 74h12l-6 8Z",
        evenodd: true,
      },
    ],
  },
  rat: {
    name: "Rat",
    words: "skaven vermin",
    paths: [
      {
        d: "M14 62c0-14 14-26 32-26 6 0 11 1 15 4l10-14 4 16c8 6 13 13 13 20 0 3-2 5-5 5H72c-2 6-8 10-16 10H30c-6 0-10 4-8 9 1 4 6 5 10 4-6 6-20 2-20-8 0-8 6-12 12-12h2c-7-1-12-4-12-8ZM70 52a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z",
        evenodd: true,
      },
      { d: "M66 40 74 24l3 18Z" },
    ],
  },
  boar: {
    name: "Boar",
    words: "pig tusk orc",
    paths: [
      {
        d: "M8 60 12 48C20 38 34 30 48 28L54 12 62 26 68 14 72 30C84 36 92 50 92 66V88H72L68 76H44C34 78 24 74 18 68H8ZM54 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
        evenodd: true,
      },
      { d: "M18 66C10 62 8 54 12 46 14 54 18 58 26 60Z" },
    ],
  },
  bear: {
    name: "Bear",
    words: "kislev",
    paths: [
      { d: "M15 24a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z" },
      { d: "M63 24a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z" },
      {
        d: "M17 56a33 32 0 1 0 66 0a33 32 0 1 0 -66 0ZM33 48a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM59 48a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM43 64H57L50 72Z",
        evenodd: true,
      },
    ],
  },
  lion: {
    name: "Lion",
    words: "cat",
    paths: [
      {
        d: "M50 4L58 14.9L70 8.6L72.4 21.9L86 21.3L82.4 34.4L94.8 39.8L86 50L94.8 60.2L82.4 65.6L86 78.7L72.4 78.1L70 91.4L58 85.1L50 96L42 85.1L30 91.4L27.6 78.1L14 78.7L17.6 65.6L5.2 60.2L14 50L5.2 39.8L17.6 34.4L14 21.3L27.6 21.9L30 8.6L42 14.9ZM22 50a28 28 0 1 0 56 0a28 28 0 1 0 -56 0Z",
        evenodd: true,
      },
      {
        d: "M26 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0ZM37.5 45a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0ZM55.5 45a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0ZM44 56H56L50 63Z",
        evenodd: true,
      },
    ],
  },
  griffon: {
    name: "Griffon",
    words: "gryphon beast",
    paths: [
      {
        d: "M88 92H58C58 78 54 68 46 62 40 60 34 62 28 66L12 70C16 60 22 50 30 44 36 38 42 34 50 32L56 12 62 30C78 38 88 56 88 76ZM50 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
        evenodd: true,
      },
      { d: "M30 66C24 64 20 66 16 72 22 72 26 70 30 70Z" },
    ],
  },
  dragon: {
    name: "Dragon",
    words: "wyrm wyvern drake",
    paths: [
      {
        d: "M6 42 34 34 46 24 42 8 56 20 70 8 68 28 80 28 78 35 89 38 85 45 94 50 89 56 95 62 92 66V92H66C64 80 58 72 48 68L28 66 42 58 8 54ZM52 40a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
        evenodd: true,
      },
      { d: "M10 48 20 46 16 52Z" },
    ],
  },
  raven: {
    name: "Raven",
    words: "crow bird morr",
    paths: [
      {
        d: "M8 34 28 30C32 22 40 18 48 20 56 22 62 30 62 38 74 44 86 56 94 74L78 72 72 66C66 72 58 76 50 76L52 86 58 90H42L44 76C36 72 32 62 34 50 32 44 30 40 26 38ZM45 28a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z",
        evenodd: true,
      },
    ],
  },
  serpent: {
    name: "Serpent",
    words: "snake viper",
    paths: [
      { d: "M30 88C12 80 16 58 38 58 60 58 78 50 72 34 68 24 58 22 50 26", stroke: 11 },
      { d: "M38 20C44 12 56 12 60 18 64 26 58 32 50 32 46 30 42 28 38 20Z" },
      { d: "M40 22 30 18 36 24 28 26Z" },
    ],
  },
  bull: {
    name: "Bull",
    words: "ox minotaur",
    paths: [
      {
        d: "M30 34H70L74 58C74 76 64 88 50 88 36 88 26 76 26 58ZM36 52a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM56 52a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM41 76a3 4 0 1 0 6 0a3 4 0 1 0 -6 0ZM53 76a3 4 0 1 0 6 0a3 4 0 1 0 -6 0Z",
        evenodd: true,
      },
      { d: "M30 40C16 38 6 26 8 8 16 22 26 26 38 30Z" },
      { d: "M70 40C84 38 94 26 92 8 84 22 74 26 62 30Z" },
      { d: "M26 40 16 46 28 50Z" },
      { d: "M74 40 84 46 72 50Z" },
    ],
  },
  stag: {
    name: "Stag",
    words: "deer hart antler",
    paths: [
      {
        d: "M38 44H62L58 78C56 86 54 90 50 90 46 90 44 86 42 78ZM42.5 56a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM52.5 56a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z",
        evenodd: true,
      },
      { d: "M36 46 24 40 34 52Z" },
      { d: "M64 46 76 40 66 52Z" },
      { d: "M42 42C34 32 28 22 30 8M31 26 18 18M29 15 20 6", stroke: 5 },
      { d: "M58 42C66 32 72 22 70 8M69 26 82 18M71 15 80 6", stroke: 5 },
    ],
  },
  horse: {
    name: "Horse",
    words: "steed knight bretonnia",
    paths: [
      {
        d: "M72 92H30C30 80 38 72 46 66 40 64 34 66 26 70 20 72 12 68 12 60 12 52 20 44 30 36 36 26 44 18 52 12L58 4 62 14C78 22 88 40 86 60 84 72 80 82 72 92ZM42.5 34a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z",
        evenodd: true,
      },
    ],
  },
  bat: {
    name: "Bat",
    words: "vampire night",
    paths: [
      {
        d: "M50 30L46 24L44 34L36 34L24 30L8 34L14 42L12 52L20 50L26 58L32 54L40 62L46 60L50 72L50 72L54 60L60 62L68 54L74 58L80 50L88 52L86 42L92 34L76 30L64 34L56 34L54 24L50 30Z",
      },
    ],
  },
  spider: {
    name: "Spider",
    words: "arachnid forest goblin",
    paths: [
      { d: "M37 60a13 17 0 1 0 26 0a13 17 0 1 0 -26 0Z" },
      { d: "M41 38a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" },
      {
        d: "M42 40L26 24.3L12 18M42 47L20 36.9L6 41M42 54L20 49.5L6 64M42 61L26 62.1L12 87M58 40L74 24.3L88 18M58 47L80 36.9L94 41M58 54L80 49.5L94 64M58 61L74 62.1L88 87",
        stroke: 4.5,
      },
    ],
  },
} as const satisfies Record<string, SigilArt>;
