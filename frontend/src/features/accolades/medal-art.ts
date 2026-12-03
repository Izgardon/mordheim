import type { AccoladeTheme, AccoladeTier } from "./types";

/**
 * The medal's look (William, 3 Dec 2026: "A, struck medals with ribbons, aged", the mock-up's
 * drawing): tarnished metal by tier, a faded ribbon by theme, and the wear a seeded random gives
 * each medal, so the same medal always looks the same. Pure: the paths and colours `Medal` draws.
 */

/** Tarnished metals: duller highlights, darker shadows, and the bright of a worn rim. */
export const METALS: Record<
  AccoladeTier,
  { hi: string; mid: string; lo: string; deep: string; wear: string }
> = {
  bronze: { hi: "#c99a6e", mid: "#8e5a36", lo: "#4a2914", deep: "#2c170b", wear: "#e0b48a" },
  silver: { hi: "#d9d6cf", mid: "#8f9296", lo: "#47494c", deep: "#242526", wear: "#efece5" },
  gold: { hi: "#e3c97c", mid: "#a8822f", lo: "#5c4210", deep: "#352507", wear: "#f2dd9b" },
};

/** A ribbon's colour and its pale centre stripe, by what the accolade is for. */
export const RIBBONS: Record<AccoladeTheme, { cloth: string; stripe: string }> = {
  kills: { cloth: "#6e2a20", stripe: "#cdbf9c" },
  shooting: { cloth: "#34493a", stripe: "#cdbf9c" },
  magic: { cloth: "#33405f", stripe: "#cdbf9c" },
  endurance: { cloth: "#2b2622", stripe: "#b3a587" },
  coin: { cloth: "#4d2d52", stripe: "#c4ac63" },
};

/** The SVG filters every medal shares, defined once on the page (`MedalDefs`). */
export const FILTERS = {
  grime: "medal-grime",
  verdigris: "medal-verdigris",
  cloth: "medal-cloth",
} as const;

/** A seeded random in [0, 1): the same seed, the same draws. */
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

/** A seed from text (an accolade's code and its unit). */
export function seedOf(text: string) {
  return [...text].reduce((sum, char) => sum + char.charCodeAt(0), 7);
}

const fixed = (value: number) => value.toFixed(1);

/** Fine scratches across the face: one path of short strokes. */
export function scratchPath(random: () => number, count = 7) {
  let path = "";
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = 12 + random() * 26;
    const length = 6 + random() * 12;
    const turn = angle + (random() - 0.5);
    const x = 50 + reach * Math.cos(angle);
    const y = 52 + reach * Math.sin(angle);
    path += `M${fixed(x)} ${fixed(y)} l${fixed(length * Math.cos(turn))} ${fixed(length * Math.sin(turn))} `;
  }
  return path.trim();
}

export type Blood = {
  splat: string;
  drops: { cx: number; cy: number; r: number }[];
  drip: string | null;
};

/**
 * Blood on some medals (about a third go clean): a splat with its drops on the face, the rim or
 * the ribbon (`ribbonY`, in the medal's own coordinates), and now and then a drip.
 */
export function bloodSpatter(random: () => number, ribbonY: number): Blood | null {
  if (random() > 0.68) return null;
  const places: [number, number][] = [
    [50 + (random() - 0.5) * 50, 52 + (random() - 0.5) * 50],
    [50 + 40 * Math.cos(random() * 6.3), 52 + 40 * Math.sin(random() * 6.3)],
    [42 + random() * 16, ribbonY],
  ];
  const [cx, cy] = places[Math.floor(random() * 3)];
  let splat = "";
  for (let index = 0; index <= 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    const reach = 5.5 + random() * 4.5;
    const x = cx + reach * Math.cos(angle);
    const y = cy + reach * 0.8 * Math.sin(angle);
    splat += `${index ? " L" : "M"}${fixed(x)} ${fixed(y)}`;
  }
  const drops = Array.from({ length: 6 }, () => {
    const angle = random() * 6.3;
    const distance = 8 + random() * 11;
    return {
      cx: Number(fixed(cx + distance * Math.cos(angle))),
      cy: Number(fixed(cy + distance * Math.sin(angle))),
      r: Number(fixed(0.8 + random() * 1.7)),
    };
  });
  const drip =
    random() > 0.5 ? `M${fixed(cx)} ${fixed(cy)} q1 6 0 ${fixed(8 + random() * 6)}` : null;
  return { splat: `${splat} Z`, drops, drip };
}

/** Everything a medal's wear draws from its seed, in the order the mock-up drew it. */
export function medalWear(seed: string) {
  const random = seededRandom(seedOf(seed));
  const rimTurn = Math.round(random() * 360);
  const scratches = scratchPath(random);
  const blood = bloodSpatter(random, -18);
  return { rimTurn, scratches, blood };
}
