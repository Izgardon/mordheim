import { between, seeded, type Random } from "@/features/map/art/random";

/**
 * The burnt city along the horizon, our own shapes made once from a seeded chance, so every visit
 * draws the same one: three ranks of gabled houses, broken walls and spired towers, and the ruined
 * cathedral (its nave's roof half gone, a rose window, one tower broken) right of the middle.
 */

/** As wide as the widest screen's page, so a phone sees its middle at the same size. */
export const SKYLINE_WIDTH = 2480;
export const SKYLINE_HEIGHT = 260;

type Rank = {
  /** The walls' height, lowest and highest. */
  low: number;
  high: number;
  /** How wide a house is, narrowest and widest. */
  wide: [number, number];
  /** The share of houses that are towers. */
  towers: number;
  /** The share of houses with a lit window. */
  lit?: number;
};

const n = (value: number) => value.toFixed(1);
const H = SKYLINE_HEIGHT;

/** One rank: its outline, the roofs' lit edges and its windows, each one path. */
function rank(random: Random, { low, high, wide, towers, lit = 0 }: Rank) {
  let outline = "";
  let edges = "";
  let windows = "";
  let x = -10;
  while (x < SKYLINE_WIDTH + 10) {
    const w = between(random, ...wide);
    const h = between(random, low, high);
    const top = H - h;
    const kind = random();
    if (kind < 0.5) {
      const roof = w * between(random, 0.7, 1.25);
      outline += `M${n(x)} ${H}V${n(top)}L${n(x + w / 2)} ${n(top - roof)}L${n(x + w)} ${n(top)}V${H}Z`;
      edges += `M${n(x + w / 2)} ${n(top - roof)}L${n(x + w)} ${n(top)}`;
      // a chimney
      if (random() < 0.5)
        outline += `M${n(x + w * 0.68)} ${n(top)}v${n(-roof * 0.8)}h4v${n(roof * 0.8)}Z`;
    } else if (kind < 0.74) {
      outline += `M${n(x)} ${H}V${n(top - 8)}l${n(w * 0.2)} 7 ${n(w * 0.15)} -12 ${n(w * 0.2)} 16 ${n(w * 0.2)} -7 ${n(w * 0.25)} 15V${H}Z`;
      // a bare rafter over a broken wall
      if (random() < 0.5)
        outline += `M${n(x + 3)} ${n(top - 4)}L${n(x + w / 2)} ${n(top - w * 0.8)}l2 1L${n(x + 6)} ${n(top - 3)}Z`;
    } else if (kind < 0.74 + towers) {
      const tower = w * 0.55;
      const up = high * between(random, 0.5, 0.95);
      const eaves = n(top - up * 0.4);
      const tip = `${n(x + tower / 2)} ${n(top - up * 1.35)}`;
      outline += `M${n(x)} ${H}V${eaves}h${n(tower)}V${H}ZM${n(x - 2)} ${eaves}L${tip}L${n(x + tower + 2)} ${eaves}Z`;
      outline += `M${n(x + tower)} ${H}V${n(top + 8)}h${n(w - tower)}V${H}Z`;
      edges += `M${tip}L${n(x + tower + 2)} ${eaves}`;
    } else outline += `M${n(x)} ${H}V${n(top)}h${n(w)}V${H}Z`;
    // high under the eaves, clear of the header's words
    if (random() < lit)
      windows += `M${n(x + w * between(random, 0.25, 0.6))} ${n(top + between(random, 6, 14))}h3.2v5.6h-3.2Z`;
    x += w * between(random, 0.72, 1.02);
  }
  return { outline, edges, windows };
}

// a chance whose roofs leave the rose window and the comet in sight
const random = seeded(212);
export const FAR = rank(random, { low: 76, high: 100, wide: [18, 36], towers: 0.2 });
export const MIDDLE = rank(random, { low: 58, high: 92, wide: [22, 44], towers: 0.14, lit: 0.6 });
export const NEAR = rank(random, { low: 26, high: 50, wide: [30, 60], towers: 0.04 });

/** The cathedral and the comet stand in a 1240 wide drawing laid over the city's middle. */
export const LANDMARKS_AT = (SKYLINE_WIDTH - 1240) / 2;
export const NAVE =
  "M930 260V128L948 122V66L958 30 968 66V110L978 116 1008 92 1022 104 1030 98 1040 112 1052 108V84L1060 78 1066 86 1074 74V260Z";
export const ROSE = "M1000 138a13 13 0 1 0 .1 0Z";
export const TRACERY = "M1000 138v26M987 151h26M991 142l18 18M1009 142l-18 18";
/** The twin-tailed comet: its two tails, then its star. */
export const TAILS = ["M712 92L900 24 722 100Z", "M714 96L922 68 720 104Z"];
export const STAR = "M715 88l2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6Z";
