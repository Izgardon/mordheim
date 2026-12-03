import { useLayoutEffect, useRef, useState, type DependencyList } from "react";

/**
 * How many of a line's chips, taken in order, fit whole in `room` px with `gap` px between them:
 * the first always counts, as it is never hidden (a title wider than the line truncates).
 */
export function fittingCount(widths: number[], room: number, gap: number): number {
  let used = 0;
  let count = 0;
  for (const width of widths) {
    used += (count ? gap : 0) + width;
    // half a pixel: the line's width is whole pixels, a chip's fractional
    if (count && used > room + 0.5) break;
    count += 1;
  }
  return count;
}

/**
 * The chips of a one-line row that fit whole beside its arrow (William, 2 Dec 2026: "please just
 * put as many as can fit in line with dropdown not behind it"), measured whenever the line or a
 * chip changes size or `deps` change. Every chip stays laid out so it can be measured; the caller
 * hides those from `count` on.
 */
export function useFittingChips<T extends HTMLElement>(total: number, deps: DependencyList) {
  const line = useRef<T>(null);
  const [count, setCount] = useState(total);
  useLayoutEffect(() => {
    const element = line.current;
    if (!element) return;
    const chips = Array.from(element.children) as HTMLElement[];
    const measure = () => {
      const widths = chips.map((chip) => chip.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      setCount(fittingCount(widths, element.clientWidth, gap));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    chips.forEach((chip) => observer.observe(chip));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `deps` are the caller's chips
  }, deps);
  return { line, count };
}
