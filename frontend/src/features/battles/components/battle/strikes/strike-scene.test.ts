/**
 * Where a strike winds up, flies and lands from what the screen holds (a target off the screen
 * taken at its edge), and when another player's brings his victim into view.
 */
import { describe, expect, it } from "vitest";

import { spatterShapes } from "./blood-art";
import { thrown } from "./scatter-art";
import {
  arcOf,
  clip,
  EDGE_HIT,
  EDGE_INSET,
  EDGE_OUTSIDE,
  edgeBox,
  edgePoint,
  edgeStart,
  onScreen,
  scrollFirst,
  wholeShown,
} from "./strike-geometry";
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
  it("knows what is on the screen and shown in its column, and comes in from the nearest side", () => {
    expect(onScreen(box(10, 790), view)).toBe(true);
    expect(onScreen(box(10, 820), view)).toBe(false);
    expect(clip(box(10, 760), box(0, 0, 400, 800))).toEqual(box(10, 760, 100, 40));
    expect(clip(box(10, 900), box(0, 0, 400, 800))).toBeNull();
    expect(wholeShown(box(10, 760), box(10, 760, 100, 40))).toBe(false);
    expect(wholeShown(box(10, 100), box(10, 100))).toBe(true);
    expect(edgeStart({ x: 50, y: 300 }, view)).toEqual({ x: -EDGE_OUTSIDE, y: 300 });
    expect(edgeStart({ x: 350, y: 300 }, view)).toEqual({ x: 400 + EDGE_OUTSIDE, y: 300 });
  });

  it("sets off from the card's edge facing the target, and lands just inside the screen for one off it", () => {
    expect(edgePoint(box(0, 0), { x: 250, y: 430 })).toEqual({ x: 65, y: 60 });
    expect(edgePoint(box(0, 0), { x: 50, y: 30 })).toEqual({ x: 50, y: 30 });
    const below = edgeBox(box(300, 1900), view);
    expect(below).toEqual({
      left: 350 - EDGE_HIT / 2,
      top: 800 - EDGE_INSET - EDGE_HIT / 2,
      width: EDGE_HIT,
      height: EDGE_HIT,
    });
  });

  it("arcs a shot up across the screen, whichever way it goes, tipping at its ends", () => {
    const right = arcOf({ x: 0, y: 300 }, { x: 300, y: 300 });
    expect(right.lift).toBeLessThan(0);
    expect(right.tilt).toBeLessThan(0);
    const left = arcOf({ x: 300, y: 300 }, { x: 0, y: 300 });
    expect(left.lift).toBeGreaterThan(0);
    expect(Math.abs(arcOf({ x: 0, y: 0 }, { x: 2000, y: 0 }).lift)).toBe(56);
  });

  it("scrolls first only for another player's strike on a card not wholly shown, the reader idle", () => {
    const low = box(10, 760);
    const seen = box(10, 760, 100, 40);
    expect(scrollFirst({ own: false, victim: low, seen, busy: false })).toBe(true);
    expect(scrollFirst({ own: false, victim: low, seen: null, busy: false })).toBe(true);
    expect(scrollFirst({ own: true, victim: low, seen, busy: false })).toBe(false);
    expect(scrollFirst({ own: false, victim: low, seen, busy: true })).toBe(false);
    const shown = box(10, 100);
    expect(scrollFirst({ own: false, victim: shown, seen: shown, busy: false })).toBe(false);
    expect(scrollFirst({ own: false, victim: null, seen: null, busy: false })).toBe(false);
  });
});

describe("sceneOf", () => {
  it("winds up and flies from the killer's card to the victim's, who falls, with the medals on the killer", () => {
    const measured = {
      ...none,
      killerCard: box(0, 0),
      victimCard: box(200, 400),
      crack: box(210, 430, 80, 20),
    };
    const scene = sceneOf(strike({ accolades: ["a", "b", "c"] }), measured, view);
    expect(scene).toMatchObject({
      windup: { x: 65, y: 60 },
      flight: { from: { x: 65, y: 60 }, to: { x: 250, y: 430 }, arc: { lift: 0 }, motes: [] },
      on: "card",
      fall: { card: box(200, 400), crack: box(210, 430, 80, 20) },
      flash: box(0, 0),
    });
    expect(scene?.medals).toHaveLength(MEDALS_SHOWN);
  });

  it("arcs an arrow and sheds a bolt's motes along its way", () => {
    const measured = { ...none, killerCard: box(0, 0), victimCard: box(200, 400) };
    const shot = sceneOf(strike({ theme: "shooting" }), measured, view);
    expect(shot?.flight?.arc.lift).not.toBe(0);
    const bolt = sceneOf(strike({ theme: "magic" }), measured, view);
    expect(bolt?.flight?.motes.map((mote) => mote.at)).toEqual([0.22, 0.4, 0.58, 0.76]);
  });

  it("lands on the victim's chip when his side isn't shown, from the killer's chip or an edge", () => {
    const fromChip = sceneOf(
      strike(),
      { ...none, killerChip: box(0, 0), victimChip: box(200, 0) },
      view
    );
    expect(fromChip).toMatchObject({ on: "chip", fall: null, flash: null, medals: [] });
    expect(fromChip?.windup).toEqual(fromChip?.flight?.from);
    const fromEdge = sceneOf(strike(), { ...none, victimCard: box(300, 100) }, view);
    expect(fromEdge?.flight?.from).toEqual({ x: 400 + EDGE_OUTSIDE, y: 130 });
    expect(fromEdge?.windup).toBeNull();
  });

  it("takes a victim off the screen at its edge, on the way to him, with no fall", () => {
    const scene = sceneOf(
      strike(),
      { ...none, killerCard: box(0, 600), victimChip: box(200, -80) },
      view
    );
    expect(scene).toMatchObject({ on: "edge", fall: null, hit: edgeBox(box(200, -80), view) });
  });

  it("lands an other kill alone, an out of action with no flash, and plays nothing with nothing shown", () => {
    const other = sceneOf(strike({ theme: "other" }), { ...none, victimCard: box(0, 0) }, view);
    expect(other).toMatchObject({ flight: null, windup: null, on: "card" });
    const put = sceneOf(
      strike({ theme: null, killer: null, killerSide: null }),
      { ...none, victimCard: box(0, 0) },
      view
    );
    expect(put).toMatchObject({ flight: null, flash: null, fall: { card: box(0, 0) } });
    expect(sceneOf(strike(), none, view)).toBeNull();
  });
});

describe("the blood and what a hit throws", () => {
  it("is the same splash for the same strike, and closed", () => {
    expect(spatterShapes(4)).toEqual(spatterShapes(4));
    expect(spatterShapes(4).splash).not.toEqual(spatterShapes(5).splash);
    expect(spatterShapes(4).splash).toMatch(/^M.* Z$/);
  });

  it("throws the same pieces for the same strike, within their headings and reach", () => {
    const spec = {
      count: 8,
      from: 110,
      to: 250,
      far: [20, 44] as [number, number],
      size: [2, 4] as [number, number],
    };
    const pieces = thrown(7, spec);
    expect(pieces).toEqual(thrown(7, spec));
    expect(pieces).toHaveLength(8);
    for (const piece of pieces) {
      expect(piece.turn).toBeGreaterThanOrEqual(110);
      expect(piece.turn).toBeLessThanOrEqual(250);
      expect(piece.far).toBeGreaterThanOrEqual(20);
      expect(piece.far).toBeLessThanOrEqual(44);
    }
  });
});
