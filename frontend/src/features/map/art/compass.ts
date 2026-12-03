/**
 * The compass rose's shapes, about (0, 0): sixteen points (the four winds longest, then the four
 * between, then the eight between those), each split into a lit half and a shaded half, and the
 * ring's ticks every five degrees.
 */
const at = (angle: number, r: number) =>
  `${(Math.cos(angle) * r).toFixed(2)} ${(Math.sin(angle) * r).toFixed(2)}`;

export function compassRose() {
  const lit: string[] = [];
  const shade: string[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const [length, width] = i % 4 === 0 ? [70, 11] : i % 2 === 0 ? [50, 8] : [34, 5];
    const tip = at(angle, length);
    lit.push(`M0 0L${at(angle - Math.PI / 2, width)}L${tip}Z`);
    shade.push(`M0 0L${tip}L${at(angle + Math.PI / 2, width)}Z`);
  }
  // the minor points first, so the winds lie over them
  const order = (list: string[]) => [
    ...list.filter((_, i) => i % 2),
    ...list.filter((_, i) => i % 4 === 2),
    ...list.filter((_, i) => i % 4 === 0),
  ];
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const angle = (i / 72) * Math.PI * 2;
    return `M${at(angle, 54)}L${at(angle, i % 2 ? 57 : 59)}`;
  }).join("");
  return { points: order(lit).map((d, i) => ({ lit: d, shade: order(shade)[i] })), ticks };
}
