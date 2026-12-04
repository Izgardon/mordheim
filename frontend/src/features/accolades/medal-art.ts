import type { AccoladeTheme, AccoladeTier } from "./types";

/**
 * The medal's look (William, 4 Dec 2026: "bring it back a bit as they look pixelated instead of
 * clean, remove the blood and most scratches, just keep them slightly weathered"): metal by tier,
 * a ribbon by theme and a light weathering a seeded random gives each medal, so the same medal
 * always looks the same. Vector shapes and gradients only, so it stays sharp at every size. Pure:
 * the paths and colours `Medal` draws.
 */

/** Slightly tarnished metals: highlight, body, shadow, the embossing's depth and a worn rim's bright. */
export const METALS: Record<
  AccoladeTier,
  { hi: string; mid: string; lo: string; deep: string; wear: string }
> = {
  bronze: { hi: "#d8a77a", mid: "#9a6440", lo: "#5a3319", deep: "#3a200e", wear: "#efc59c" },
  silver: { hi: "#e6e4de", mid: "#a2a5a8", lo: "#5a5c5f", deep: "#2f3133", wear: "#f7f5f0" },
  gold: { hi: "#f0d98e", mid: "#b98f37", lo: "#6b4e15", deep: "#3f2c08", wear: "#fbe9b0" },
};

/** Bronze's touch of verdigris, kept faint. */
export const VERDIGRIS = "#6f9a86";

/** A ribbon's colour and its pale centre stripe, by what the accolade is for. */
export const RIBBONS: Record<AccoladeTheme, { cloth: string; stripe: string }> = {
  kills: { cloth: "#7a2e23", stripe: "#d6c8a4" },
  shooting: { cloth: "#3a5241", stripe: "#d6c8a4" },
  magic: { cloth: "#394769", stripe: "#d6c8a4" },
  endurance: { cloth: "#302a25", stripe: "#bdaf8f" },
  coin: { cloth: "#57335c", stripe: "#cdb56b" },
};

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

/** One faint scratch across the face, kept clear of the rim. */
export function scratchPath(random: () => number) {
  const angle = random() * Math.PI * 2;
  const reach = 10 + random() * 16;
  const length = 7 + random() * 7;
  const turn = angle + Math.PI / 2 + (random() - 0.5) * 0.8;
  const x = 50 + reach * Math.cos(angle);
  const y = 52 + reach * Math.sin(angle);
  return `M${fixed(x)} ${fixed(y)} l${fixed(length * Math.cos(turn))} ${fixed(length * Math.sin(turn))}`;
}

/**
 * Everything a medal's weathering draws from its seed: where the rim is worn bright, where the
 * light catches and the tarnish gathers (a gradient's centre, in the medal's own units), and one
 * faint scratch on about half of them.
 */
export function medalWear(seed: string) {
  const random = seededRandom(seedOf(seed));
  const rimTurn = Math.round(random() * 360);
  const shine = { x: Number(fixed(34 + random() * 14)), y: Number(fixed(30 + random() * 14)) };
  const tarnish = { x: Number(fixed(30 + random() * 40)), y: Number(fixed(60 + random() * 20)) };
  const scratch = random() < 0.5 ? scratchPath(random) : null;
  return { rimTurn, shine, tarnish, scratch };
}
