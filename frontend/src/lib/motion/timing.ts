/**
 * Whether an element is animating, and for how long, read from its computed style. The timings
 * themselves are tokens in `styles/motion.css`; this only reads what the browser resolved, so a
 * reader who asks for reduced motion (`animation: none`) and jsdom (no stylesheet) both read
 * "not animating" and every change happens at once.
 */
export type AnimationStyle = Pick<
  CSSStyleDeclaration,
  "animationName" | "animationDuration" | "animationDelay"
>;

/** A computed list of times ("0.28s, 160ms") in milliseconds; anything unreadable is 0. */
export function parseTimes(list: string): number[] {
  return list
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const value = parseFloat(part);
      if (Number.isNaN(value)) return 0;
      if (part.endsWith("ms")) return value;
      return part.endsWith("s") ? value * 1000 : 0;
    });
}

/** The animations named on the element, "none" and blanks left out. */
export function animationNames(style: AnimationStyle): string[] {
  return (style.animationName ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name && name !== "none");
}

/**
 * When the element's last animation ends, in milliseconds from now: each named animation's delay
 * plus its duration (the browser repeats a shorter list of times over the names).
 */
export function animationTotalMs(style: AnimationStyle): number {
  const names = (style.animationName ?? "").split(",").map((name) => name.trim());
  const durations = parseTimes(style.animationDuration ?? "");
  const delays = parseTimes(style.animationDelay ?? "");
  let total = 0;
  names.forEach((name, index) => {
    if (!name || name === "none") return;
    const duration = durations.length ? durations[index % durations.length] : 0;
    const delay = delays.length ? delays[index % delays.length] : 0;
    total = Math.max(total, Math.max(0, delay) + duration);
  });
  return total;
}

/** Whether the element has an animation that takes any time at all. */
export const animates = (style: AnimationStyle) =>
  animationNames(style).length > 0 && animationTotalMs(style) > 0;

/** A little past an animation's end, for a browser that never says it ended (a hidden tab). */
export const END_SLACK_MS = 50;
