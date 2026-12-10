/**
 * The shapes of a blood spatter, our own, seeded by the strike so the same one always looks the
 * same: a splash whose edge runs out in tendrils, a darker heart, and drops thrown outward, each
 * drawn out along its flight.
 */
const round = (value: number) => Math.round(value * 10) / 10;

/** A steady run of numbers from 0 to 1 for a seed (a hash of the seed and each step). */
export function seeded(seed: number) {
  let step = 0;
  return () => {
    step += 1;
    const value = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
    return value - Math.floor(value);
  };
}

/** A closed blob through points around the centre, smoothed through their midpoints. */
export function blobPath(radii: number[]) {
  const points = radii.map((radius, index) => {
    const turn = (index / radii.length) * Math.PI * 2;
    return [Math.cos(turn) * radius, Math.sin(turn) * radius];
  });
  const mid = (a: number[], b: number[]) => [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)];
  const start = mid(points[points.length - 1], points[0]);
  const curves = points.map((point, index) => {
    const next = mid(point, points[(index + 1) % points.length]);
    return `Q${round(point[0])} ${round(point[1])} ${next[0]} ${next[1]}`;
  });
  return `M${start[0]} ${start[1]} ${curves.join(" ")} Z`;
}

export function spatterShapes(seed: number) {
  const random = seeded(seed);
  // every third point runs out into a tendril
  const splash = Array.from({ length: 21 }, (_, index) =>
    index % 3 === 0 ? 24 + random() * 16 : 11 + random() * 6
  );
  const heart = Array.from({ length: 9 }, () => 5 + random() * 4);
  const drops = Array.from({ length: 9 }, () => {
    const turn = random() * 360;
    const far = 30 + random() * 18;
    const size = 1.2 + random() * 2.6;
    return { turn: round(turn), far: round(far), rx: round(size * 1.9), ry: round(size) };
  });
  return { splash: blobPath(splash), heart: blobPath(heart), drops, turn: round(random() * 360) };
}
