import { describe, expect, it } from "vitest";

import type { MapDistrict } from "../types";
import { markerColour } from "./DistrictNode";

const district = (patch: Partial<MapDistrict>) =>
  ({ id: 1, name: "Rich Quarter", colour: "#336699", holder: null, ...patch }) as MapDistrict;

describe("a district's marker", () => {
  it("stays empty while nobody holds it, whatever its own colour", () => {
    expect(markerColour(district({}))).toBeNull();
  });

  it("takes its holder's colour, else the district's", () => {
    const holder = { colour: "#aa2222" } as NonNullable<MapDistrict["holder"]>;
    expect(markerColour(district({ holder }))).toBe("#aa2222");
    expect(markerColour(district({ holder: { ...holder, colour: "" } }))).toBe("#336699");
  });
});
