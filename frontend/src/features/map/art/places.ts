/**
 * The landmarks' places on the sheet (each where its district of the default layout sits), how much
 * open ground each keeps clear of houses, and the city's roads between them.
 */
import type { Point } from "../map-geometry";
import { RIVER_HALF, riverDistance, wallPoint } from "./geography";

export const PLACES = {
  temple: { x: 1286, y: 435 },
  palace: { x: 467, y: 502 },
  market: { x: 1016, y: 484 },
  amphitheatre: { x: 819, y: 615 },
  cemetery: { x: 338, y: 808 },
  morr: { x: 435, y: 835 },
  clock: { x: 1133, y: 785 },
  gaol: { x: 224, y: 668 },
  statue: { x: 621, y: 214 },
  gardens: { x: 338, y: 408 },
  executioner: { x: 427, y: 650 },
  merchants: { x: 800, y: 444 },
  barracks: { x: 378, y: 205 },
  library: { x: 1107, y: 241 },
  cityHall: { x: 1155, y: 470 },
  sages: { x: 1224, y: 624 },
  moot: { x: 1286, y: 272 },
  fence: { x: 976, y: 358 },
  quayside: { x: 810, y: 299 },
  dwarves: { x: 224, y: 518 },
} satisfies Record<string, Point>;

/** Ground each landmark keeps for itself: no house is built within it. */
export const CLEARINGS: { at: Point; r: number }[] = [
  { at: PLACES.temple, r: 50 },
  { at: PLACES.palace, r: 50 },
  { at: PLACES.market, r: 46 },
  { at: PLACES.amphitheatre, r: 54 },
  { at: PLACES.cemetery, r: 50 },
  { at: PLACES.morr, r: 30 },
  { at: PLACES.clock, r: 26 },
  { at: PLACES.gaol, r: 36 },
  { at: PLACES.statue, r: 30 },
  { at: PLACES.gardens, r: 44 },
  { at: PLACES.executioner, r: 32 },
  { at: PLACES.merchants, r: 22 },
  { at: PLACES.barracks, r: 44 },
  { at: PLACES.library, r: 40 },
  { at: PLACES.cityHall, r: 30 },
  { at: PLACES.sages, r: 28 },
  { at: PLACES.moot, r: 26 },
  { at: PLACES.fence, r: 12 },
  { at: PLACES.dwarves, r: 30 },
];

export function inClearing(p: Point, margin = 0) {
  for (const { at, r } of CLEARINGS) {
    const reach = r + margin;
    const dx = p.x - at.x;
    const dy = p.y - at.y;
    if (dx < reach && dx > -reach && dy < reach && dy > -reach && dx * dx + dy * dy < reach * reach)
      return true;
  }
  return false;
}

/** Where a gate stands: the point of the wall nearest its district. */
export function gateOnWall(district: Point): Point {
  let best = wallPoint(0);
  for (let i = 0; i < 720; i++) {
    const p = wallPoint((i / 720) * Math.PI * 2);
    if (
      Math.hypot(p.x - district.x, p.y - district.y) <
      Math.hypot(best.x - district.x, best.y - district.y)
    ) {
      best = p;
    }
  }
  return best;
}

/** Where Middle Bridge leaves each bank, on the road across at the bridge's height. */
export function bridgeEnds(y: number, x: number) {
  let west = x;
  let east = x;
  while (riverDistance({ x: west, y }) < RIVER_HALF + 4) west -= 1;
  while (riverDistance({ x: east, y }) < RIVER_HALF + 4) east += 1;
  return { west: { x: west - 4, y }, east: { x: east + 4, y } };
}

const P = PLACES;

/**
 * The roads, each as a few points a smooth curve passes through: the great roads from the gates to
 * the market and over Middle Bridge (`main`), then the streets between the landmarks.
 */
export function roadPlan(bridge: { west: Point; east: Point }) {
  const gate = {
    west: { x: 179, y: 358 },
    east: { x: 1358, y: 620 },
    south: { x: 765, y: 889 },
    river: { x: 900, y: 126 },
  };
  const main: Point[][] = [
    [
      gate.west,
      { x: 240, y: 366 },
      { x: 300, y: 377 },
      { x: 362, y: 372 },
      { x: 420, y: 392 },
      { x: 472, y: 420 },
      { x: 530, y: 450 },
      bridge.west,
    ],
    [
      bridge.east,
      { x: 720, y: 470 },
      { x: 762, y: 455 },
      P.merchants,
      { x: 862, y: 452 },
      { x: 930, y: 468 },
      P.market,
    ],
    [
      P.market,
      { x: 1070, y: 494 },
      { x: 1132, y: 502 },
      { x: 1192, y: 522 },
      { x: 1252, y: 562 },
      { x: 1302, y: 600 },
      gate.east,
    ],
    [
      gate.river,
      { x: 894, y: 172 },
      { x: 880, y: 215 },
      { x: 872, y: 258 },
      { x: 878, y: 302 },
      { x: 920, y: 332 },
      P.fence,
      { x: 1002, y: 412 },
      P.market,
    ],
    [
      gate.south,
      { x: 772, y: 848 },
      { x: 790, y: 800 },
      { x: 786, y: 740 },
      { x: 760, y: 680 },
      { x: 752, y: 610 },
      { x: 768, y: 540 },
      { x: 788, y: 490 },
      P.merchants,
    ],
  ];
  const streets: Point[][] = [
    [
      P.market,
      { x: 1034, y: 420 },
      { x: 1062, y: 350 },
      { x: 1086, y: 290 },
      P.library,
      { x: 1180, y: 236 },
      { x: 1240, y: 252 },
      P.moot,
    ],
    [
      { x: 1132, y: 502 },
      { x: 1200, y: 464 },
      { x: 1250, y: 442 },
      P.temple,
      { x: 1302, y: 380 },
      { x: 1296, y: 320 },
      P.moot,
    ],
    [
      { x: 1192, y: 522 },
      { x: 1214, y: 580 },
      P.sages,
      { x: 1190, y: 690 },
      { x: 1150, y: 745 },
      P.clock,
    ],
    [
      P.clock,
      { x: 1060, y: 802 },
      { x: 1000, y: 815 },
      { x: 944, y: 826 },
      { x: 880, y: 830 },
      { x: 822, y: 818 },
      { x: 790, y: 800 },
    ],
    [
      bridge.west,
      { x: 592, y: 420 },
      { x: 606, y: 360 },
      { x: 616, y: 290 },
      P.statue,
      { x: 560, y: 198 },
      { x: 480, y: 194 },
      { x: 420, y: 198 },
      P.barracks,
    ],
    [{ x: 472, y: 420 }, { x: 485, y: 335 }, { x: 540, y: 280 }, { x: 582, y: 248 }, P.statue],
    [
      bridge.west,
      { x: 584, y: 522 },
      { x: 552, y: 578 },
      { x: 500, y: 620 },
      P.executioner,
      { x: 420, y: 720 },
      { x: 428, y: 790 },
      P.morr,
    ],
    [P.executioner, { x: 360, y: 652 }, { x: 298, y: 662 }, P.gaol],
    [
      { x: 420, y: 392 },
      { x: 402, y: 470 },
      { x: 372, y: 520 },
      { x: 330, y: 545 },
      { x: 288, y: 551 },
      { x: 232, y: 540 },
      { x: 182, y: 520 },
    ],
    [{ x: 288, y: 551 }, { x: 270, y: 610 }, { x: 246, y: 646 }, P.gaol],
    [{ x: 428, y: 790 }, { x: 380, y: 800 }, P.cemetery],
    [P.barracks, { x: 344, y: 262 }, { x: 330, y: 330 }, { x: 320, y: 376 }],
    [
      { x: 1002, y: 412 },
      { x: 1060, y: 350 },
    ],
    [P.fence, { x: 1030, y: 320 }, { x: 1086, y: 290 }],
    [P.market, { x: 1010, y: 560 }, { x: 1080, y: 590 }, { x: 1140, y: 640 }, { x: 1190, y: 690 }],
    [
      { x: 862, y: 452 },
      { x: 880, y: 540 },
      { x: 900, y: 610 },
      { x: 905, y: 700 },
      { x: 900, y: 770 },
      { x: 880, y: 830 },
    ],
    [
      { x: 752, y: 610 },
      { x: 700, y: 640 },
      { x: 690, y: 700 },
    ],
  ];
  return { main, streets };
}
