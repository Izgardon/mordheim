import { describe, expect, it } from "vitest";

import {
  neighboursOf,
  roadBetween,
  roadEnds,
  searchDistricts,
  withDistrict,
  withoutDistrict,
  withRoad,
} from "./map-graph";
import { makeDistrict, makeMapPage } from "@/test/map-fixtures";

describe("the map's roads and districts", () => {
  const page = makeMapPage();

  it("lists a district's neighbours by name, whichever end of the road it is", () => {
    expect(neighboursOf(page, 1).map((district) => district.name)).toEqual([
      "Rich Quarter",
      "The Rock",
    ]);
    expect(neighboursOf(page, 3).map((district) => district.name)).toEqual(["Middle Bridge"]);
  });

  it("finds the road between two districts either way", () => {
    expect(roadBetween(page.connections, 3, 1)?.id).toBe(11);
    expect(roadBetween(page.connections, 2, 3)).toBeUndefined();
  });

  it("finds districts by any part of the name, those starting with it first", () => {
    const names = (query: string) => searchDistricts(page.districts, query).map((d) => d.name);
    expect(names("r")).toEqual(["Rich Quarter", "Middle Bridge", "The Rock"]);
    expect(names("rock")).toEqual(["The Rock"]);
    expect(names("  ")).toEqual([]);
  });

  it("writes a saved district in its place, or adds it by name", () => {
    const moved = withDistrict(page, makeDistrict({ id: 2, name: "Rich Quarter", x: 1 }));
    expect(moved.districts.find((district) => district.id === 2)?.x).toBe(1);
    const added = withDistrict(page, makeDistrict({ id: 9, name: "Amphitheatre" }));
    expect(added.districts[0].name).toBe("Amphitheatre");
  });

  it("takes a removed district's roads with it, and adds a road once", () => {
    const left = withoutDistrict(page, 1);
    expect(left.connections).toEqual([]);
    expect(withRoad(page, page.connections[0]).connections).toHaveLength(2);
    expect(withRoad(page, { id: 12, a: 2, b: 3 }).connections).toHaveLength(3);
  });

  it("draws only roads whose two districts are on the map", () => {
    const broken = { ...page, connections: [...page.connections, { id: 99, a: 1, b: 404 }] };
    expect(roadEnds(broken).map(({ road }) => road.id)).toEqual([10, 11]);
  });
});
