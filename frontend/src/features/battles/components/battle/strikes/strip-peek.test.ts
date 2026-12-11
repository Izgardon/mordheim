/**
 * The phone's strip peeking back in for a strike (William, 11 Dec 2026): held at the column's top
 * while a strike plays with the strip scrolled away, the strike laid out once it has slid in, and
 * slid away when the last one ends; a strip in view, or none marked (the web's), is left alone.
 */
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { holdStrip } from "./strip-peek";

/** The phone's battle column with the strip in it, at `top` on the screen. */
function column(top: number) {
  const scroller = document.createElement("div");
  scroller.style.overflowY = "auto";
  scroller.getBoundingClientRect = () => ({ left: 0, top: 60, width: 390, height: 600 }) as DOMRect;
  const strip = document.createElement("div");
  strip.dataset.strikeStrip = "";
  strip.getBoundingClientRect = () => ({ left: 0, top, width: 390, height: 70 }) as DOMRect;
  scroller.append(strip);
  document.body.append(scroller);
  return strip;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("holdStrip", () => {
  it("brings a strip scrolled away in for the strike, and lets it go after", () => {
    const strip = column(-400);
    const ready = vi.fn();
    const release = holdStrip(ready);
    expect(strip.dataset.stripPeek).toBe("in");
    expect(ready).toHaveBeenCalledOnce();
    release();
    expect(strip.dataset.stripPeek).toBeUndefined();
  });

  it("lays the strike out only once the strip has slid in, and slides it away at the end", () => {
    vi.useFakeTimers();
    pretendAnimating("plate-strip-in", "0.2s");
    const strip = column(-400);
    const ready = vi.fn();
    const release = holdStrip(ready);
    expect(ready).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(300));
    expect(ready).toHaveBeenCalledOnce();
    release();
    expect(strip.dataset.stripPeek).toBe("out");
    act(() => vi.advanceTimersByTime(300));
    expect(strip.dataset.stripPeek).toBeUndefined();
  });

  it("stays up while overlapping strikes play, until the last one ends", () => {
    const strip = column(-400);
    const first = holdStrip(vi.fn());
    const second = vi.fn();
    const last = holdStrip(second);
    expect(second).toHaveBeenCalledOnce();
    first();
    first();
    expect(strip.dataset.stripPeek).toBe("in");
    last();
    expect(strip.dataset.stripPeek).toBeUndefined();
  });

  it("leaves a strip in view where it is", () => {
    const strip = column(60);
    const ready = vi.fn();
    holdStrip(ready);
    expect(ready).toHaveBeenCalledOnce();
    expect(strip.dataset.stripPeek).toBeUndefined();
  });

  it("plays at once with no strip marked (the web's stays held at the top)", () => {
    const ready = vi.fn();
    holdStrip(ready)();
    expect(ready).toHaveBeenCalledOnce();
  });
});
