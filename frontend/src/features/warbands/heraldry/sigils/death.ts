import type { SigilArt } from "../sigil-art";

/** The Death sigils: death and the dark, our own drawings on a 100 x 100 box (`sigil-art.ts`). */
export const DEATH = {
  skull: {
    name: "Skull",
    words: "death undead",
    paths: [
      {
        d: "M50 14c-18 0-30 12-30 28 0 10 5 17 11 21v12c0 3 2 5 5 5h28c3 0 5-2 5-5V63c6-4 11-11 11-21 0-16-12-28-30-28ZM30 45a8 8 0 1 0 16 0a8 8 0 1 0-16 0ZM54 45a8 8 0 1 0 16 0a8 8 0 1 0-16 0ZM46 64l4-8 4 8Z",
        evenodd: true,
      },
    ],
  },
  horned_skull: {
    name: "Horned skull",
    words: "chaos daemon beastmen",
    paths: [
      {
        d: "M50 30c-15 0-25 10-25 23 0 8 4 14 9 17v9c0 3 2 4 4 4h24c2 0 4-1 4-4v-9c5-3 9-9 9-17 0-13-10-23-25-23ZM33 55a7 7 0 1 0 14 0a7 7 0 1 0-14 0ZM53 55a7 7 0 1 0 14 0a7 7 0 1 0-14 0ZM46 72l4-7 4 7Z",
        evenodd: true,
      },
      { d: "M30 44C16 40 8 26 12 8 18 22 26 28 38 32Z" },
      { d: "M70 44C84 40 92 26 88 8 82 22 74 28 62 32Z" },
    ],
  },
  crossed_bones: {
    name: "Crossed bones",
    words: "bones death",
    paths: [
      { d: "M20 20L80 80M80 20L20 80", stroke: 9 },
      { d: "M6.5 21a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M14.5 13a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M74.5 89a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M82.5 81a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M80.5 21a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M72.5 13a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M12.5 89a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
      { d: "M4.5 81a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0Z" },
    ],
  },
  scythe: {
    name: "Scythe",
    words: "reaper morr harvest",
    paths: [
      { d: "M64 8 34 94", stroke: 7 },
      { d: "M66 12C46 4 22 10 8 30 26 22 44 20 62 24Z" },
      { d: "M44 52 56 58", stroke: 6 },
    ],
  },
  hourglass: {
    name: "Hourglass",
    words: "time sand",
    paths: [
      {
        d: "M20 8H80V18H72C72 36 58 44 54 50 58 56 72 64 72 82H80V92H20V82H28C28 64 42 56 46 50 42 44 28 36 28 18H20ZM36 18C36 32 46 40 50 44 54 40 64 32 64 18Z",
        evenodd: true,
      },
    ],
  },
  chaos_star: {
    name: "Chaos star",
    words: "chaos eight arrows",
    paths: [
      {
        d: "M50 6L43 18L47.5 18L47.5 40L52.5 40L52.5 18L57 18ZM81.1 18.9L67.7 22.4L70.9 25.6L55.3 41.2L58.8 44.7L74.4 29.1L77.6 32.3ZM94 50L82 43L82 47.5L60 47.5L60 52.5L82 52.5L82 57ZM81.1 81.1L77.6 67.7L74.4 70.9L58.8 55.3L55.3 58.8L70.9 74.4L67.7 77.6ZM50 94L57 82L52.5 82L52.5 60L47.5 60L47.5 82L43 82ZM18.9 81.1L32.3 77.6L29.1 74.4L44.7 58.8L41.2 55.3L25.6 70.9L22.4 67.7ZM6 50L18 57L18 52.5L40 52.5L40 47.5L18 47.5L18 43ZM18.9 18.9L22.4 32.3L25.6 29.1L41.2 44.7L44.7 41.2L29.1 25.6L32.3 22.4Z",
      },
      { d: "M38 50a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z" },
    ],
  },
  eye: {
    name: "Eye",
    words: "watcher seeing",
    paths: [
      {
        d: "M4 50C22 22 78 22 96 50 78 78 22 78 4 50ZM30 50a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z",
        evenodd: true,
      },
      { d: "M39 50a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z" },
    ],
  },
} as const satisfies Record<string, SigilArt>;
