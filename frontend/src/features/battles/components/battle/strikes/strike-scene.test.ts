/** Where a strike flies and lands from what the screen holds, and when another player's brings his victim into view. */
import { describe, expect, it } from "vitest";

import { spatterShapes } from "./blood-art";
import { EDGE_OUTSIDE, edgeStart, onScreen, scrollFirst, wholeOnScreen } from "./strike-geometry";
import type { Strike } from "./strike-plan";
import { MEDALS_SHOWN, sceneOf, type Measured } from "./strike-scene";

const view = { width: 400, height: 800 };
const box = (left: number, top: number, width = 100, height = 60) => ({ left, top, width, height });
const strike = (more: Partial<Strike> = {}): Strike => ({
  id: 4,
  theme: "melee",
  killer: "w3:hero:1",
  killerSide: "warband:3",
  victim: "w4:hero:9",
  victimSide: "warband:4",
  falls: true,
  accolades: [],
  own: true,
  ...more,
});
const none: Measured = {
  killerCard: null,
  killerChip: null,
  victimCard: null,
  victimChip: null,
  crack: null,
};

describe("the geometry", () => {
  it("knows what is on the screen, and comes in from the nearest side", () => {
    expect(onScreen(box(10, 790), view)).toBe(true);
    expect(onScreen(box(10, 820), view)).toBe(false);
    expect(wholeOnScreen(box(10, 790), view)).toBe(false);
    expect(edgeStart({ x: 50, y: 300 }, view)).toEqual({ x: -EDGE_OUTSIDE, y: 300 });
    expect(edgeStart({ x: 350, y: 300 }, view)).toEqual({ x: 400 + EDGE_OUTSIDE, y: 300 });
  });

  it("scrolls first only for another player's strike on a card not wholly shown, the reader idle", () => {
    const low = box(10, 760);
    expect(scrollFirst({ own: false, victim: low, view, busy: false })).toBe(true);
    expect(scrollFirst({ own: true, victim: low, view, busy: false })).toBe(false);
    expect(scrollFirst({ own: false, victim: low, view, busy: true })).toBe(false);
    expect(scrollFirst({ own: false, victim: box(10, 100), view, busy: false })).toBe(false);
    expect(scrollFirst({ own: false, victim: null, view, busy: false })).toBe(false);
  });
});

describe("sceneOf", () => {
  it("flies from the killer's card to the victim's, who falls, and drops the medals on the killer", () => {
    const measured = {
      ...none,
      killerCard: box(0, 0),
      victimCard: box(200, 400),
      crack: box(210, 430, 80, 20),
    };
    const scene = sceneOf(strike({ accolades: ["a", "b", "c"] }), measured, view);
    expect(scene).toMatchObject({
      path: { from: { x: 50, y: 30 }, to: { x: 250, y: 430 } },
      onCard: true,
      fall: { card: box(200, 400), crack: box(210, 430, 80, 20) },
      flash: box(0, 0),
    });
    expect(scene?.medals).toHaveLength(MEDALS_SHOWN);
  });

  it("lands on the victim's chip when his side isn't shown, from the killer's chip or an edge", () => {
    const fromChip = sceneOf(
      strike(),
      { ...none, killerChip: box(0, 0), victimChip: box(200, 0) },
      view
    );
    expect(fromChip).toMatchObject({ onCard: false, fall: null, flash: null, medals: [] });
    expect(fromChip?.path?.from).toEqual({ x: 50, y: 30 });
    const fromEdge = sceneOf(strike(), { ...none, victimCard: box(300, 100) }, view);
    expect(fromEdge?.path?.from).toEqual({ x: 400 + EDGE_OUTSIDE, y: 130 });
  });

  it("lands an other kill alone, an out of action with no flash, and plays nothing with nothing shown", () => {
    const other = sceneOf(strike({ theme: "other" }), { ...none, victimCard: box(0, 0) }, view);
    expect(other).toMatchObject({ path: null, onCard: true });
    const put = sceneOf(
      strike({ theme: null, killer: null, killerSide: null }),
      { ...none, victimCard: box(0, 0) },
      view
    );
    expect(put).toMatchObject({ path: null, flash: null, fall: { card: box(0, 0) } });
    expect(sceneOf(strike(), none, view)).toBeNull();
  });
});

describe("the blood", () => {
  it("is the same splash for the same strike, and closed", () => {
    expect(spatterShapes(4)).toEqual(spatterShapes(4));
    expect(spatterShapes(4).splash).not.toEqual(spatterShapes(5).splash);
    expect(spatterShapes(4).splash).toMatch(/^M.* Z$/);
  });
});
