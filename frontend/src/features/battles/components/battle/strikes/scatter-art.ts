import { seeded } from "./blood-art";

/**
 * What a hit throws out (sparks, splinters, drops, motes), seeded by the strike so the same one
 * always looks the same: each piece's heading, where it starts and lands, its size and its spin.
 * In the hit's own drawing, -50 to 50 across.
 */
export type Thrown = { turn: number; near: number; far: number; size: number; spin: number };

export type ThrowSpec = {
  count: number;
  /** The headings they go out on, in degrees: all round by default. */
  from?: number;
  to?: number;
  near?: number;
  far: [number, number];
  size: [number, number];
};

const round = (value: number) => Math.round(value * 10) / 10;

export function thrown(seed: number, spec: ThrowSpec): Thrown[] {
  const random = seeded(seed);
  const from = spec.from ?? 0;
  const to = spec.to ?? 360;
  const near = spec.near ?? 0;
  return Array.from({ length: spec.count }, (_, index) => {
    // spread evenly, each nudged, so none bunch up
    const share = (to - from) / spec.count;
    const turn = from + share * (index + 0.2 + random() * 0.6);
    const far = spec.far[0] + random() * (spec.far[1] - spec.far[0]);
    const size = spec.size[0] + random() * (spec.size[1] - spec.size[0]);
    const spin = (random() < 0.5 ? -1 : 1) * (160 + random() * 260);
    return { turn: round(turn), near, far: round(far), size: round(size), spin: Math.round(spin) };
  });
}
