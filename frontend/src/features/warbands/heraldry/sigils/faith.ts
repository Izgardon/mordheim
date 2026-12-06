import type { SigilArt } from "../sigil-art";

/** The Faith sigils: faith and the heavens, our own drawings on a 100 x 100 box (`sigil-art.ts`). */
export const FAITH = {
  chalice: {
    name: "Chalice",
    words: "grail cup sigmar",
    paths: [
      {
        d: "M24 10H76C76 38 64 52 54 54V74C62 76 70 80 72 88H28C30 80 38 76 46 74V54C36 52 24 38 24 10Z",
      },
    ],
  },
  book: {
    name: "Book",
    words: "tome scripture lore",
    paths: [
      {
        d: "M50 24C38 16 22 16 8 20V80C22 76 38 76 50 84 62 76 78 76 92 80V20C78 16 62 16 50 24ZM48 28h4v52h-4Z",
        evenodd: true,
      },
    ],
  },
  hand: {
    name: "Hand",
    words: "palm oath",
    paths: [
      { d: "M24 52C24 46 30 44 34 48L38 54V40H72V70C72 84 62 92 50 92 38 92 30 86 26 76Z" },
      { d: "M40 42V14M51 40V8M62 42V12M71 46V24", stroke: 10 },
    ],
  },
  heart: {
    name: "Heart",
    words: "love shallya",
    paths: [
      {
        d: "M50 88C20 66 8 48 8 32 8 18 18 10 30 10 40 10 46 16 50 24 54 16 60 10 70 10 82 10 92 18 92 32 92 48 80 66 50 88Z",
      },
    ],
  },
  sun: {
    name: "Sun",
    words: "day light",
    paths: [
      {
        d: "M50 4L57 23.9L73 10.2L69.1 30.9L89.8 27L76.1 43L96 50L76.1 57L89.8 73L69.1 69.1L73 89.8L57 76.1L50 96L43 76.1L27 89.8L30.9 69.1L10.2 73L23.9 57L4 50L23.9 43L10.2 27L30.9 30.9L27 10.2L43 23.9ZM26 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z",
        evenodd: true,
      },
      { d: "M31 50a19 19 0 1 0 38 0a19 19 0 1 0 -38 0Z" },
    ],
  },
  moon: {
    name: "Moon",
    words: "crescent night mannslieb",
    paths: [{ d: "M64 6A44 44 0 1 0 64 94 50 50 0 0 1 64 6Z" }],
  },
  star: {
    name: "Star",
    words: "light",
    paths: [
      {
        d: "M50 4L56.9 33.4L82.5 17.5L66.6 43.1L96 50L66.6 56.9L82.5 82.5L56.9 66.6L50 96L43.1 66.6L17.5 82.5L33.4 56.9L4 50L33.4 43.1L17.5 17.5L43.1 33.4Z",
      },
    ],
  },
  comet: {
    name: "Comet",
    words: "twin-tailed sigmar",
    paths: [
      { d: "M66 22a16 16 0 1 1 0 32 16 16 0 0 1 0-32Z" },
      { d: "M54 46 8 92l6-16-10 4 16-22-12 2 20-20-10-2 24-10Z" },
    ],
  },
  flame: {
    name: "Flame",
    words: "fire witch hunter",
    paths: [
      {
        d: "M50 6c4 14 22 22 22 46 0 10-4 18-10 23 2-8 0-16-6-21 1 9-3 16-9 19 3-8-2-18-9-22 0 12-12 16-12 28 0 4 1 8 3 11-9-5-15-15-15-27 0-26 30-33 36-57Z",
      },
      { d: "M38 84c0-8 8-12 10-20 4 8 14 12 14 22 0 6-5 10-12 10s-12-5-12-12Z" },
    ],
  },
} as const satisfies Record<string, SigilArt>;
