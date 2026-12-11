import { chain, chaosStar, skull, type Fittings } from "./banner-fittings";

/**
 * The evil banners (William, 11 Dec 2026: "can we swap out some banner shape options for some more
 * evil ones, can edit their bar and top part as well, maybe a few chaos symbols around those parts"):
 * each hung on the same 120 x 220 box a little lower than the classic shapes (its cloth from y 7), so
 * its own bar and the top set on it have room above. Our own path data.
 */

/** A plain iron bar, the cloth's top edge tucked under it. */
const IRON_BAR = "M0 2H120V9H0Z";

const spikes = [8, 21, 34, 47, 60, 73, 86, 99, 112]
  .map((x) => `M${x - 2} 2L${x} -5L${x + 2} 2Z`)
  .join("");

const boneKnobs = [1, 119]
  .flatMap((x) => [3, 8].map((y) => `M${x - 2.7} ${y}a2.7 2.7 0 1 1 5.4 0a2.7 2.7 0 1 1-5.4 0Z`))
  .join("");

/** A great horn rising from the bar's left end and curling in; the right one mirrors it. */
const HORNS =
  "M-6 9C-9 -3 -1 -12 21 -13C10 -8 5 -3 7 2ZM126 9C129 -3 121 -12 99 -13C110 -8 115 -3 113 2Z";
const HORN_RIDGES =
  "M-6 0.5l6.5 2.5M-2.5 -5.5l5.5 4M4 -9.5l3.5 5M126 0.5l-6.5 2.5M122.5 -5.5l-5.5 4M116 -9.5l-3.5 5";

const flayedHide: Fittings = {
  bar: [{ d: `M3 3H117V8H3Z${boneKnobs}`, metal: "bone" }],
  top: [{ d: skull(60, -5.5, 13), metal: "bone", evenodd: true }],
};

const batWing: Fittings = {
  bar: [{ d: IRON_BAR + spikes, metal: "iron" }],
  top: [{ d: chaosStar(-1.5, 5.5, 6.5) + chaosStar(121.5, 5.5, 6.5), metal: "gilt" }],
  /** Each wing's finger bones, fanned from the bar's ends out to its points. */
  hung: [{ d: "M8 9L20 176M8 9L46 206M112 9L100 176M112 9L74 206", metal: "iron", line: 2 }],
};

const maw: Fittings = {
  bar: [{ d: IRON_BAR, metal: "iron" }],
  top: [
    { d: HORNS, metal: "bone" },
    { d: HORN_RIDGES, metal: "iron", line: 0.9 },
    { d: chaosStar(60, -4, 8.5), metal: "gilt" },
  ],
};

const trophy: Fittings = {
  bar: [{ d: `${IRON_BAR}M0 0.5L-7.5 5.5L0 10.5ZM120 0.5L127.5 5.5L120 10.5Z`, metal: "iron" }],
  top: [{ d: chaosStar(60, -4, 10), metal: "gilt" }],
  hung: [
    { d: chain(0, 9, 64) + chain(120, 9, 64), metal: "iron", line: 1.1 },
    { d: skull(0, 69.5, 10) + skull(120, 69.5, 10), metal: "bone", evenodd: true },
    { d: "M86 146L105 123", metal: "iron", line: 2 },
    { d: "M105 123l1-8 4 5ZM105 123l8-1-5-4Z", metal: "bone" },
  ],
};

export const EVIL_BANNER_ART = {
  flayed_hide: {
    name: "Flayed hide",
    cloth:
      "M60 11Q92 15 119 4L117 13L111 19L113 25L104 31C112 58 115 104 107 140L113 160L117 182L119 206L114 198L112 212L108 198L104 204L101 182Q92 188 78 186Q68 186 65 194L63 208L60 218L57 208L55 194Q52 186 42 186Q28 188 19 182L16 204L12 198L8 212L6 198L1 206L3 182L7 160L13 140C5 104 8 58 16 31L7 25L9 19L3 13L1 4Q28 15 60 11Z",
    sigil: { x: 30, y: 46, size: 60 },
    fittings: flayedHide,
  },
  bat_wing: {
    name: "Bat wing",
    cloth:
      "M60 7L117 7L120 112Q104 128 100 176Q82 168 74 206Q70 190 60 184Q50 190 46 206Q38 168 20 176Q16 128 0 112L3 7L60 7Z",
    sigil: { x: 30, y: 40, size: 60 },
    fittings: batWing,
  },
  maw: {
    name: "Maw",
    cloth:
      "M60 7L116 7L116 164Q113 190 104 214Q102 180 95 153L90 186L85 149.6L79 180L73 147L68 176L64 146.1L60 192L56 146.1L52 176L47 147L41 180L35 149.6L30 186L25 153Q18 180 16 214Q7 190 4 164L4 7L60 7Z",
    sigil: { x: 30, y: 40, size: 60 },
    fittings: maw,
  },
  trophy: {
    name: "Trophy standard",
    cloth:
      "M4 7H116V188L109 206L102 178L91 190L82 166L72 196L63 176L55 212L45 174L35 188L27 168L17 202L10 180L4 196ZM22.5 132a3.5 4 0 1 0 7 0a3.5 4 0 1 0-7 0ZM93 62a3 3.5 0 1 0 6 0a3 3.5 0 1 0-6 0ZM83.5 146a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0Z",
    evenodd: true,
    sigil: { x: 30, y: 44, size: 60 },
    fittings: trophy,
  },
} as const;
