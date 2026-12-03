/**
 * Where the houses stand: rows along every street, each house turned to its street, a second row
 * behind some, then the blocks filled in near their streets so the hearts of the bigger blocks stay
 * open as yards and gardens. Bigger and taller towards the middle of the city, sparser by the walls;
 * many ruined, and most of all, and burned, about the Pit.
 */
import type { Point } from "../map-geometry";
import { add, along, box } from "./forms";
import { PIT, wallDistance } from "./geography";
import { FootprintGrid } from "./grid";
import { inClearing } from "./places";
import { between, seeded, type Random } from "./random";
import { buildable, type StreetMap } from "./streets";

export type HouseState = "whole" | "holed" | "ruin";
export type House = {
  c: Point;
  /** Along the street, and back from it. */
  w: number;
  d: number;
  angle: number;
  height: number;
  /** The ridge runs across the street: the gable end faces it. */
  gableOn: boolean;
  hip: boolean;
  state: HouseState;
  burnt: boolean;
};
export type Yard = { c: Point; r: number };

const centrality = (p: Point) => Math.max(0, Math.min(1, 1 - wallDistance(p)));

/** Fires that swept parts of the city, besides the Pit's. */
function fires(random: Random) {
  return Array.from({ length: 6 }, () => ({
    at: { x: between(random, 260, 1280), y: between(random, 230, 800) },
    r: between(random, 35, 75),
  }));
}

function sizeAt(p: Point, random: Random, main: boolean) {
  const middle = centrality(p);
  const grow = 1 + middle * 0.5 + (main ? 0.15 : 0);
  return { w: between(random, 6.5, 11) * grow, d: between(random, 6.5, 10) * grow };
}

export function layHouses(map: StreetMap, random = seeded(1349)) {
  const placed = new FootprintGrid();
  const houses: House[] = [];
  const yards: Yard[] = [];
  const plots: Point[][] = [];
  const burns = fires(random);

  // the cheapest test first: most places tried are already built on
  const room = (corners: Point[], c: Point) =>
    placed.fits(corners, 0.2) &&
    corners.every((p) => buildable(p, 1) && !inClearing(p)) &&
    corners.every((p) => map.grid.clear(p, 0.6)) &&
    map.grid.clear(c, 0.6);

  const build = (c: Point, w: number, d: number, angle: number) => {
    const corners = box(c, w, d, angle);
    if (!room(corners, c)) return false;
    placed.add(corners);
    const fromPit = Math.hypot(c.x - PIT.x, c.y - PIT.y);
    const nearPit = Math.exp(-Math.max(0, fromPit - 96) / 110);
    const inFire = burns.some((fire) => Math.hypot(c.x - fire.at.x, c.y - fire.at.y) < fire.r);
    const ruin = 0.13 + 0.6 * nearPit + (inFire ? 0.25 : 0);
    const roll = random();
    houses.push({
      c,
      w,
      d,
      angle,
      height: 2.5 + centrality(c) * 5 + random() * 2.5,
      gableOn: random() < 0.4,
      hip: w > 12 && d > 10 && random() < 0.25,
      state: roll < ruin * 0.5 ? "ruin" : roll < ruin ? "holed" : "whole",
      burnt: (inFire && random() < 0.7) || random() < nearPit * 0.9,
    });
    return true;
  };

  // rows along the streets, the widest first
  for (const street of [...map.streets].sort((a, b) => b.width - a.width)) {
    for (const side of [1, -1]) {
      let carry = random() * 4;
      for (let i = 1; i < street.points.length; i++) {
        const a = street.points[i - 1];
        const b = street.points[i];
        const step = Math.hypot(b.x - a.x, b.y - a.y);
        carry -= step;
        if (carry > 0) continue;
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const across = along(angle + (side * Math.PI) / 2);
        const { w, d } = sizeAt(a, random, street.kind === "road");
        const setback = street.width / 2 + between(random, 0.5, 1.1);
        const front = add(a, across, setback + d / 2);
        if (wallDistance(a) > 0.6 && random() < (wallDistance(a) - 0.6) * 1.4) {
          carry = between(random, 6, 16);
          continue;
        }
        if (build(front, w, d, angle)) {
          carry = w + (random() < 0.8 ? between(random, 0.25, 0.6) : between(random, 2, 6));
          if (random() < 0.55 + centrality(a) * 0.3) {
            const back = sizeAt(a, random, false);
            build(add(front, across, d / 2 + 0.4 + back.d / 2), back.w, back.d, angle);
          }
        } else carry = 1.5;
      }
    }
  }

  /** A kitchen garden, where there is room for one. */
  const plot = (p: Point, angle: number) => {
    const corners = box(p, between(random, 9, 16), between(random, 7, 12), angle);
    if (
      corners.every((q) => buildable(q, 1) && !inClearing(q) && map.grid.clear(q, 0.5)) &&
      placed.fits(corners, 1)
    ) {
      placed.add(corners);
      plots.push(corners);
    }
  };

  // fill the blocks in near their streets; deep in a block, leave yards with a tree or two
  for (let y = 120; y < 900; y += 6) {
    for (let x = 160; x < 1380; x += 6) {
      const p = { x: x + between(random, -3, 3), y: y + between(random, -3, 3) };
      if (!placed.fits(box(p, 1, 1, 0), 0) || !buildable(p, 2) || inClearing(p)) continue;
      const street = map.grid.nearest(p, 40);
      if (!street) {
        if (random() < 0.05) yards.push({ c: p, r: between(random, 2.6, 4.6) });
        else if (random() < 0.04) plot(p, random() * Math.PI);
        continue;
      }
      if (random() < Math.max(0, wallDistance(p) - 0.55) * 1.5) {
        if (random() < 0.8) plot(p, street.angle);
        continue;
      }
      const { w, d } = sizeAt(p, random, false);
      const angle = street.angle + (random() < 0.12 ? Math.PI / 2 : 0);
      // a smaller house where a big one won't go
      if (!build(p, w, d, angle) && !build(p, w * 0.7, d * 0.75, angle))
        build(p, w * 0.5, d * 0.6, angle);
    }
  }
  return {
    houses,
    plots,
    yards: yards.filter((yard) => placed.fits(box(yard.c, yard.r * 2, yard.r * 2, 0), 0.5)),
  };
}
