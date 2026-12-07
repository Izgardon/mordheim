import type { KeyboardEvent } from "react";

/**
 * Tab takes a field's placeholder when it is empty, then moves on as Tab does (William, 7 Dec
 * 2026: "when i am writing out tables and it says 1-2 if i press tab it should populate just that
 * and then still tab"). For fields whose placeholder is the value most likely typed: a table's rolls.
 */
export function tabFill(placeholder: string, fill: (value: string) => void) {
  return (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Tab" || event.shiftKey || !placeholder) return;
    if (event.currentTarget.value !== "") return;
    fill(placeholder);
  };
}

/**
 * The roll a table's next row most likely holds, from the row before it: "1-2" then "3-4", "3"
 * then "4", "11-16" then "21-26" on a D66's tens. `first` for the first row, or a row after one
 * we can't read.
 */
export function nextRoll(previous: string | undefined, first: string) {
  const text = (previous ?? "").trim();
  const span = /^(\d+)\s*-\s*(\d+)$/.exec(text);
  if (span) {
    const [low, high] = [Number(span[1]), Number(span[2])];
    if (high >= low) return `${high + 1}-${high + 1 + (high - low)}`;
  }
  if (/^\d+$/.test(text)) return String(Number(text) + 1);
  return first;
}
