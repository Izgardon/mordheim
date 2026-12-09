import { describe, expect, it } from "vitest";

import { animates, animationNames, animationTotalMs, parseTimes } from "./timing";

const style = (animationName: string, animationDuration = "", animationDelay = "") => ({
  animationName,
  animationDuration,
  animationDelay,
});

describe("motion timing", () => {
  it("reads computed times in seconds or milliseconds", () => {
    expect(parseTimes("0.28s, 160ms")).toEqual([280, 160]);
    expect(parseTimes("")).toEqual([]);
    expect(parseTimes("auto")).toEqual([0]);
  });

  it("leaves out none and blanks", () => {
    expect(animationNames(style("none"))).toEqual([]);
    expect(animationNames(style(""))).toEqual([]);
    expect(animationNames(style("plate-unfold, none"))).toEqual(["plate-unfold"]);
  });

  it("ends with the last animation's delay and duration, a short list of times repeating", () => {
    expect(
      animationTotalMs(style("plate-unfold, plate-unfold-land", "0.28s, 0.16s", "0s, 0.28s"))
    ).toBe(440);
    expect(animationTotalMs(style("a, b", "0.3s", "0s"))).toBe(300);
    expect(animationTotalMs(style("none", "0.3s"))).toBe(0);
  });

  // reduced motion sets `animation: none`, and jsdom has no stylesheet: either way nothing waits
  it("says nothing animates with no animation, or one that takes no time", () => {
    expect(animates(style("none", "0.3s"))).toBe(false);
    expect(animates(style("", ""))).toBe(false);
    expect(animates(style("plate-in-right", "0s"))).toBe(false);
    expect(animates(style("plate-in-right", "0.3s"))).toBe(true);
  });
});
