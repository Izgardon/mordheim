/** Where a workshop path is, and the warband or list a reference page was opened from. */
import { describe, expect, it } from "vitest";

import { originState, readOrigin, workshopPlace } from "./workshop-focus";

describe("workshop focus", () => {
  it.each([
    ["", "index"],
    ["lists", "index"],
    ["warbands/41", "warband"],
    ["lists/90", "list"],
    ["items", "reference"],
    ["boons-banes", "reference"],
    ["dramatis-personae", "reference"],
  ])("reads %j as %s", (rest, place) => {
    expect(workshopPlace(rest)).toBe(place);
  });

  it("reads back the origin a Reference link carries, and nothing else", () => {
    const origin = { path: "/workshop/13/warbands/41", label: "Iron Vultures" };

    expect(readOrigin(originState(origin))).toEqual(origin);
    expect(readOrigin(null)).toBeNull();
    expect(readOrigin({ workshopOrigin: { path: 4 } })).toBeNull();
    expect(readOrigin({ other: origin })).toBeNull();
  });
});
