/**
 * Chance for the drawing, made the same every time: a seeded sequence and smooth noise built from
 * it, so every visit draws the same city.
 */

/** A seeded sequence (mulberry32), so the drawing never changes between visits. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Random = () => number;

/** A number between `low` and `high`. */
export const between = (random: Random, low: number, high: number) => low + random() * (high - low);

/**
 * Smooth noise along a loop of `length` (it joins up at the ends): `octaves` layers of value noise,
 * each twice as fine and half as strong as the last, between about -1 and 1.
 */
export function loopNoise(random: Random, length: number, coarsest: number, octaves = 4) {
  const layers = Array.from({ length: octaves }, (_, i) => {
    const count = Math.max(3, Math.round(length / (coarsest / 2 ** i)));
    return { count, size: 0.5 ** i, values: Array.from({ length: count }, () => random() * 2 - 1) };
  });
  const total = layers.reduce((sum, layer) => sum + layer.size, 0);
  return (at: number) => {
    const t = (((at / length) % 1) + 1) % 1;
    let sum = 0;
    for (const { count, size, values } of layers) {
      const x = t * count;
      const i = Math.floor(x);
      const f = x - i;
      const ease = f * f * (3 - 2 * f);
      sum += size * (values[i % count] * (1 - ease) + values[(i + 1) % count] * ease);
    }
    return sum / total;
  };
}
