/**
 * A district's marker as if painted (William, 3 Dec 2026: "to appear more handdrawn with a
 * paintbrush circle kind of way"): an ink ring laid in one stroke of the brush, swelling in the
 * middle and tapering at both ends, its end running a little past its start as an ensō does, the
 * dry tail breaking into bristle streaks; inside it an uneven wash of colour. Each is filled path
 * data about (0, 0), seeded by the district so every district has its own and keeps it. Filled
 * shapes only: no SVG filter, so thirty markers stay cheap while the map pans.
 */
import { seeded } from "./art/random";

type Wobble = (angle: number) => number;

/** A slow, uneven wander about 1: a few low waves with seeded phases and sizes. */
function wobble(random: () => number, size: number, waves = [2, 3, 5]): Wobble {
  const parts = waves.map((wave) => ({
    wave,
    phase: random() * Math.PI * 2,
    size: (size * (0.5 + random())) / wave,
  }));
  return (angle) =>
    1 + parts.reduce((sum, part) => sum + part.size * Math.sin(part.wave * angle + part.phase), 0);
}

const round = (value: number) => Math.round(value * 100) / 100;
const point = (radius: number, angle: number) =>
  `${round(radius * Math.cos(angle))} ${round(radius * Math.sin(angle))}`;

/** A closed shape through `outer` and back along `inner`. */
const band = (outer: string[], inner: string[]) =>
  `M${outer.join("L")}L${inner.reverse().join("L")}Z`;

type Stroke = {
  start: number;
  sweep: number;
  radius: (t: number) => number;
  width: (t: number) => number;
};

/** The part of the stroke from `from` to `to` (0-1 along it) between two fractions of its width. */
function strip(stroke: Stroke, from: number, to: number, lo: number, hi: number, taper = false) {
  const steps = Math.max(6, Math.ceil((to - from) * 96));
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    // a bristle lifts off before the stroke does: its own width runs out at its own end
    const lift = taper ? Math.min(1, ((to - t) / (to - from)) * 1.6) ** 0.7 : 1;
    const angle = stroke.start + stroke.sweep * t;
    const r = stroke.radius(t);
    const w = stroke.width(t);
    const mid = (lo + hi) / 2;
    const half = ((hi - lo) / 2) * lift;
    outer.push(point(r + w * (mid + half - 0.5), angle));
    inner.push(point(r + w * (mid - half - 0.5), angle));
  }
  return band(outer, inner);
}

/**
 * The ink ring: one stroke of about 1.1 turns about (0, 0) at `radius`, at most `width` thick.
 * Its last stretch is dry: the brush splits into three streaks that give out one by one.
 */
export function brushRingPath(seed: number, { radius = 10, width = 3 } = {}) {
  const random = seeded(seed * 7919 + 17);
  const start = random() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1.08 + random() * 0.07) * (random() < 0.5 ? -1 : 1);
  const wander = wobble(random, 0.09);
  // the stroke spirals a touch, so its end passes beside its start rather than over it
  const drift = (random() < 0.5 ? -1 : 1) * (0.1 + random() * 0.05);
  const pressure = wobble(random, 0.35, [3, 7, 11]);
  // where the brush presses hardest: the swell's peak, the width falling away to either end
  const bend = Math.log(0.5) / Math.log(0.3 + random() * 0.2);
  const stroke: Stroke = {
    start,
    sweep,
    radius: (t) => radius * (wander(start + sweep * t) + drift * (t - 0.5)),
    width: (t) => width * Math.max(0.08, Math.sin(Math.PI * t ** bend)) ** 0.9 * pressure(t * 9),
  };
  const dry = 0.72 + random() * 0.08;
  const streaks = [
    [0, 0.3],
    [0.4, 0.64],
    [0.74, 1],
  ].map(([lo, hi]) => strip(stroke, dry - 0.02, 0.86 + random() * 0.14, lo, hi, true));
  return strip(stroke, 0, dry, 0, 1) + streaks.join("");
}

/**
 * The wash inside the ring: an uneven blot about (0, 0), a little off centre, at about `radius`.
 * `bloom` gives the paler patch where the water pooled, a smaller blot set off to one side.
 */
export function washPath(seed: number, { radius = 9, bloom = false } = {}) {
  const random = seeded(seed * 104729 + (bloom ? 3 : 1));
  const edge = wobble(random, bloom ? 0.3 : 0.16, [2, 3, 4, 7]);
  const size = bloom ? radius * 0.55 : radius;
  const off = bloom ? radius * 0.3 : radius * 0.06;
  const towards = random() * Math.PI * 2;
  const cx = off * Math.cos(towards);
  const cy = off * Math.sin(towards);
  const steps = 40;
  const points: string[] = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = size * edge(angle);
    points.push(`${round(cx + r * Math.cos(angle))} ${round(cy + r * Math.sin(angle))}`);
  }
  return `M${points.join("L")}Z`;
}
