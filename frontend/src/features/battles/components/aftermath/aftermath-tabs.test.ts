import { describe, expect, it } from "vitest";

import { openSteps, stepFromParam, stepPath } from "./aftermath-tabs";

describe("aftermath tabs", () => {
  // William, 29 Nov 2026: "you cant click experience or navigate there until injuries are done"
  it("opens the steps in order, then all of them once done", () => {
    expect([...openSteps({ applied: [] })]).toEqual(["injuries"]);
    expect([...openSteps({ applied: ["injuries"] })]).toEqual(["injuries", "xp"]);
    expect([...openSteps({ applied: ["injuries", "xp", "explore"] })]).toEqual([
      "injuries",
      "xp",
      "explore",
    ]);
  });

  it("reads ?step= only for an open step, else lands on the first not done", () => {
    expect(stepFromParam("xp", { applied: [] })).toBe("injuries");
    expect(stepFromParam("explore", { applied: ["injuries"] })).toBe("xp");
    expect(stepFromParam(null, { applied: ["injuries"] })).toBe("xp");
    expect(stepFromParam("injuries", { applied: ["injuries", "xp", "explore"] })).toBe("injuries");
    expect(stepFromParam("nonsense", { applied: ["injuries", "xp", "explore"] })).toBe("injuries");
  });

  it("builds the path opened on a step", () => {
    expect(stepPath("/campaigns/1/battles/2/postbattle", "xp")).toBe(
      "/campaigns/1/battles/2/postbattle?step=xp"
    );
  });
});
