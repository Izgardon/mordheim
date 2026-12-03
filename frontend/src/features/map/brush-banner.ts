/**
 * A district's name banner as a stroke of a broad brush (William, 3 Dec 2026: "ragged black
 * brush-stroke banners"): a band whose top and bottom edges waver, its two ends dragged dry into
 * bristle streaks. Path data on a 100 × 20 box, stretched behind the name; seeded by the district
 * so each keeps its own stroke.
 */
import { seeded } from "./art/random";

const round = (value: number) => Math.round(value * 100) / 100;

export function bannerPath(seed: number) {
  const random = seeded(seed * 7919 + 13);
  const top: string[] = [];
  const bottom: string[] = [];
  for (let x = 5; x <= 95; x += 5) {
    top.push(`${x} ${round(1.6 + random() * 1.8)}`);
    bottom.push(`${x} ${round(18.4 - random() * 1.8)}`);
  }
  // the brush's ends: ragged, as the bristles left the paper
  const end = (from: number, to: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const y = 2.5 + (i / 6) * 15;
      return `${round(from + (to - from) * random())} ${round(y)}`;
    });
  const left = end(0.5, 5).reverse();
  const right = end(95, 99.5);
  const body = `M${top.join("L")}L${right.join("L")}L${bottom.reverse().join("L")}L${left.join("L")}Z`;
  // dry streaks running past each end
  const streaks = Array.from({ length: 4 }, (_, i) => {
    const y = 3 + random() * 14;
    const height = 0.5 + random() * 0.8;
    const [from, to] = i % 2 ? [94, 100] : [6, 0];
    return `M${from} ${round(y)}L${to} ${round(y + random() - 0.5)}L${to} ${round(y + height)}L${from} ${round(y + height + 0.6)}Z`;
  });
  return body + streaks.join("");
}
