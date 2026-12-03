import { describe, expect, it } from "vitest";

import { box } from "./forms";
import { PIT, RIVER_HALF, riverDistance, wallDistance } from "./geography";
import { layHouses } from "./houses";
import { CLEARINGS } from "./places";
import { layStreets } from "./streets";

const map = layStreets();
const { houses, plots } = layHouses(map);

describe("the houses of Mordheim", () => {
  it("are laid out the same every time, thousands of them", () => {
    expect(houses.length).toBeGreaterThan(2000);
    expect(layHouses(layStreets()).houses).toEqual(houses);
  });

  it("stand inside the walls, off the river, clear of the Pit and the landmarks' ground", () => {
    for (const house of houses) {
      for (const corner of box(house.c, house.w, house.d, house.angle)) {
        expect(wallDistance(corner)).toBeLessThan(0.9);
        expect(riverDistance(corner)).toBeGreaterThan(RIVER_HALF);
        expect(Math.hypot(corner.x - PIT.x, corner.y - PIT.y)).toBeGreaterThan(90);
        for (const { at, r } of CLEARINGS) {
          expect(Math.hypot(corner.x - at.x, corner.y - at.y)).toBeGreaterThanOrEqual(r);
        }
      }
    }
  });

  it("are more often ruined, and burned, near the Pit than out by the walls", () => {
    const share = (list: typeof houses, test: (h: (typeof houses)[number]) => boolean) =>
      list.filter(test).length / list.length;
    const near = houses.filter((h) => Math.hypot(h.c.x - PIT.x, h.c.y - PIT.y) < 200);
    const far = houses.filter((h) => Math.hypot(h.c.x - PIT.x, h.c.y - PIT.y) > 500);
    expect(share(near, (h) => h.state !== "whole")).toBeGreaterThan(
      share(far, (h) => h.state !== "whole")
    );
    expect(share(near, (h) => h.burnt)).toBeGreaterThan(share(far, (h) => h.burnt) * 2);
  });

  it("leave kitchen gardens in the outskirts", () => {
    expect(plots.length).toBeGreaterThan(10);
    for (const plot of plots)
      for (const corner of plot) expect(wallDistance(corner)).toBeLessThan(0.9);
  });
});
