import { describe, expect, it } from "vitest";

import {
  ART_SIZE,
  centreOn,
  fitView,
  keepInFrame,
  markerScale,
  openingView,
  percentToWorld,
  pinchView,
  toWorld,
  twoFingers,
  worldToPercent,
  zoomAt,
  zoomLimits,
} from "./map-geometry";

const FRAME = { width: 800, height: 600 };

describe("the map's view", () => {
  it("fits the whole picture in the frame, centred", () => {
    const view = fitView(FRAME, ART_SIZE, 0);
    expect(view.scale).toBe(0.5);
    expect(view).toEqual({ scale: 0.5, x: 0, y: 50 });
  });

  it("zooms about the pointer, which stays over the same point of the picture", () => {
    const view = { x: 10, y: 20, scale: 0.5 };
    const at = { x: 300, y: 200 };
    const zoomed = zoomAt(view, 2, at, { min: 0.1, max: 4 });
    expect(zoomed.scale).toBe(1);
    expect(toWorld(zoomed, at)).toEqual(toWorld(view, at));
  });

  it("never zooms past its limits", () => {
    const limits = zoomLimits(0.5);
    expect(zoomAt({ x: 0, y: 0, scale: 0.5 }, 0.01, { x: 0, y: 0 }, limits).scale).toBe(0.25);
    expect(zoomAt({ x: 0, y: 0, scale: 0.5 }, 100, { x: 0, y: 0 }, limits).scale).toBe(4);
  });

  it("keeps some of the picture in the frame however far it is dragged", () => {
    const lost = keepInFrame({ x: 5000, y: -5000, scale: 0.5 }, FRAME, ART_SIZE);
    expect(lost.x).toBe(FRAME.width - 80);
    expect(lost.y).toBe(80 - ART_SIZE.height * 0.5);
  });

  it("centres a district in the part of the frame a panel leaves", () => {
    const view = centreOn(
      { x: 0, y: 0, scale: 1 },
      { x: 800, y: 500 },
      { x: 0, y: 0, width: 400, height: 600 }
    );
    expect(view).toEqual({ scale: 1, x: 200 - 800, y: 300 - 500 });
  });

  it("pinches: zooms by the change in the fingers' distance and follows their midpoint", () => {
    const start = { x: 0, y: 0, scale: 1 };
    const from = twoFingers({ x: 100, y: 100 }, { x: 200, y: 100 });
    const to = twoFingers({ x: 110, y: 110 }, { x: 310, y: 110 });
    const view = pinchView(start, from, to, { min: 0.1, max: 4 });
    expect(view.scale).toBe(2);
    // the picture's point under the first midpoint is under the new midpoint
    expect(toWorld(view, to.mid)).toEqual(toWorld(start, from.mid));
  });

  it("turns a district's place into the picture's pixels and back, to one decimal", () => {
    expect(percentToWorld({ x: 50, y: 25 }, ART_SIZE)).toEqual({ x: 800, y: 250 });
    expect(worldToPercent({ x: 801, y: 250 }, ART_SIZE)).toEqual({ x: 50.1, y: 25 });
    expect(worldToPercent({ x: -40, y: 1200 }, ART_SIZE)).toEqual({ x: 0, y: 100 });
  });

  it("draws markers smaller zoomed far out and a little larger zoomed in", () => {
    expect(markerScale(0.6)).toBe(1);
    expect(markerScale(0.05)).toBe(0.6);
    expect(markerScale(50)).toBe(1.4);
  });

  it("opens a phone held upright on the picture's full height, the web on the whole picture", () => {
    expect(openingView(FRAME, ART_SIZE)).toEqual(fitView(FRAME, ART_SIZE));
    const phone = openingView({ width: 360, height: 600 }, ART_SIZE);
    expect(phone.scale).toBeCloseTo(0.588);
    expect(phone.x).toBeCloseTo((360 - 1600 * phone.scale) / 2);
  });
});
