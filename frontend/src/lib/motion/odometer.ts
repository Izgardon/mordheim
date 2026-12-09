/**
 * The odometer's digit maths (components/ui/odometer.tsx): which characters of a counter roll,
 * from which digit to which. The text is lined up from its right end, as a counter's digits are,
 * so 98 → 102 rolls the units 8 → 2, the tens 9 → 0 and a new hundreds 0 → 1.
 */
export type OdometerColumn =
  | { kind: "static"; char: string }
  | { kind: "digit"; from: number; to: number; steps: number };

const isDigit = (char: string | undefined) => char !== undefined && char >= "0" && char <= "9";

export function odometerColumns(previous: string, next: string): OdometerColumn[] {
  const offset = previous.length - next.length;
  return [...next].map((char, index) => {
    if (!isDigit(char)) return { kind: "static", char };
    const before = previous[index + offset];
    const from = isDigit(before) ? Number(before) : 0;
    const to = Number(char);
    return { kind: "digit", from, to, steps: Math.abs(to - from) };
  });
}

/** The column that moves furthest (and so ends last), or -1 when nothing moves. */
export function longestColumn(columns: OdometerColumn[]): number {
  let best = -1;
  let most = 0;
  columns.forEach((column, index) => {
    if (column.kind === "digit" && column.steps > most) {
      most = column.steps;
      best = index;
    }
  });
  return best;
}

/** Where a column's strip of ten digits sits to show `digit`: a tenth of its height a digit. */
export const stripOffset = (digit: number) => `${-digit * 10}%`;
