import type { SigilArt } from "../sigil-art";

/** The Nature sigils: flowers, trees, hills and wyrdstone, our own drawings on a 100 x 100 box (`sigil-art.ts`). */
export const NATURE = {
  rose: {
    name: "Rose",
    words: "flower",
    paths: [
      { d: "M41 50a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" },
      { d: "M35.5 24a14.5 14.5 0 1 0 29 0a14.5 14.5 0 1 0 -29 0Z" },
      { d: "M63.5 23.2L77.6 12L71.3 28.8Z" },
      { d: "M60.2 42a14.5 14.5 0 1 0 29 0a14.5 14.5 0 1 0 -29 0Z" },
      { d: "M79.6 54.6L94.7 64.5L76.7 63.7Z" },
      { d: "M50.8 71a14.5 14.5 0 1 0 29 0a14.5 14.5 0 1 0 -29 0Z" },
      { d: "M54.8 79.6L50 97L45.2 79.6Z" },
      { d: "M20.2 71a14.5 14.5 0 1 0 29 0a14.5 14.5 0 1 0 -29 0Z" },
      { d: "M23.3 63.7L5.3 64.5L20.4 54.6Z" },
      { d: "M10.8 42a14.5 14.5 0 1 0 29 0a14.5 14.5 0 1 0 -29 0Z" },
      { d: "M28.7 28.8L22.4 12L36.5 23.2Z" },
    ],
  },
  lily: {
    name: "Lily",
    words: "fleur-de-lis bretonnia",
    paths: [
      { d: "M50 4C62 18 62 38 54 56H46C38 38 38 18 50 4Z" },
      { d: "M44 56C30 58 12 50 10 34 8 22 18 16 26 22 18 26 20 36 28 40 34 44 40 46 44 48Z" },
      { d: "M56 56C70 58 88 50 90 34 92 22 82 16 74 22 82 26 80 36 72 40 66 44 60 46 56 48Z" },
      { d: "M26 58H74V66H26Z" },
      { d: "M45 68C42 80 34 86 24 88 36 92 46 86 50 74 54 86 64 92 76 88 66 86 58 80 55 68Z" },
    ],
  },
  tree: {
    name: "Tree",
    words: "oak forest",
    paths: [
      { d: "M28 30a22 22 0 1 0 44 0a22 22 0 1 0 -44 0Z" },
      { d: "M13 44a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z" },
      { d: "M53 44a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z" },
      { d: "M34 52a16 16 0 1 0 32 0a16 16 0 1 0 -32 0Z" },
      { d: "M45 56H55V82L66 92H34L45 82Z" },
    ],
  },
  mountain: {
    name: "Mountain",
    words: "peak dwarf hills",
    paths: [
      { d: "M4 90 36 34 48 54 64 20 96 90ZM64 32 72 48 67 45 62 52 57 45 54 48Z", evenodd: true },
    ],
  },
  wyrdstone: {
    name: "Wyrdstone",
    words: "shard crystal warpstone",
    paths: [
      { d: "M50 4 63 22 60 82H40L37 22ZM49 20h2v54h-2Z", evenodd: true },
      { d: "M31 38 40 50V84H24L20 52Z" },
      { d: "M69 38 80 52 76 84H60V50Z" },
      { d: "M14 86H86V92H14Z" },
    ],
  },
} as const satisfies Record<string, SigilArt>;
