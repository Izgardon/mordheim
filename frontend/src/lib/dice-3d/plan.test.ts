import { describe, expect, it } from "vitest";

import { chooseRenderer, parseDice, planRoll, readoutLines, TRAY_LABELS } from "./plan";

describe("planRoll", () => {
  it("throws a d6 per die of 2D6 and adds the modifier to the total", () => {
    const plan = planRoll({ dice: "2D6+1", values: [3, 5] });

    expect(plan?.notation).toBe("2d6+1");
    expect(plan?.bodies).toEqual([
      { type: "d6", value: 3, wave: 0 },
      { type: "d6", value: 5, wave: 0 },
    ]);
    expect(plan?.total).toBe(9);
  });

  it("throws a D66 as two d6, the tens first and the units after them", () => {
    const combined = planRoll({ dice: "D66", values: [35] });
    const faces = planRoll({ dice: "D66", values: [3, 5] });

    for (const plan of [combined, faces]) {
      expect(plan?.notation).toBe("2d6");
      expect(plan?.bodies).toEqual([
        { type: "d6", value: 3, wave: 0 },
        { type: "d6", value: 5, wave: 1 },
      ]);
      expect(plan?.values).toEqual([35]);
      expect(plan?.total).toBe(35);
    }
  });

  it("throws every tens die of several D66 before any units die", () => {
    const plan = planRoll({ dice: "2D66", values: [12, 64] });

    expect(plan?.bodies.map((body) => [body.value, body.wave])).toEqual([
      [1, 0],
      [6, 0],
      [2, 1],
      [4, 1],
    ]);
  });

  it("throws a D3 as the cube marked 1, 1, 2, 2, 3, 3", () => {
    const plan = planRoll({ dice: "2D3", values: [1, 3] });

    expect(plan?.notation).toBe("2dF");
    expect(plan?.bodies.map((body) => body.value)).toEqual([-1, 1]);
    expect(plan?.total).toBe(4);
    expect(TRAY_LABELS.dF).toEqual(["1", "2", "3"]);
  });

  it("throws a D100 as the tray's tens and units pair, and a D10 as itself", () => {
    expect(planRoll({ dice: "D100", values: [100] })?.bodies).toEqual([
      { type: "d100", value: 100, wave: 0 },
    ]);
    expect(planRoll({ dice: "D10", values: [10] })?.bodies).toEqual([
      { type: "d10", value: 10, wave: 0 },
    ]);
  });

  it("throws nothing for values the dice can't show or a count that doesn't match", () => {
    expect(planRoll({ dice: "D6", values: [7] })).toBeNull();
    expect(planRoll({ dice: "D66", values: [70] })).toBeNull();
    expect(planRoll({ dice: "D3", values: [0] })).toBeNull();
    expect(planRoll({ dice: "2D6", values: [3] })).toBeNull();
    expect(planRoll({ dice: "D7", values: [3] })).toBeNull();
    expect(planRoll({ dice: "two dice", values: [3] })).toBeNull();
  });
});

describe("parseDice", () => {
  it("reads the notation as the roller and the log write it", () => {
    expect(parseDice("D6")).toEqual({ count: 1, sides: 6, modifier: 0 });
    expect(parseDice("3d6-2")).toEqual({ count: 3, sides: 6, modifier: -2 });
    expect(parseDice("31D6")).toBeNull();
  });
});

describe("readoutLines", () => {
  it("lists the values under the total only when there is more than one or a modifier", () => {
    const single = planRoll({ dice: "D66", values: [35] });
    const several = planRoll({ dice: "2D6", values: [3, 5] });

    expect(single && readoutLines(single, { dice: "D66" })).toEqual(["35", "D66", ""]);
    expect(
      several && readoutLines(several, { dice: "2d6", who: "Anna · Rats", reason: " Rout " })
    ).toEqual(["8", "2D6 · 3, 5", "Anna · Rats · Rout"]);
  });
});

describe("chooseRenderer", () => {
  it("draws on WebGL2, falls back to CSS dice without it, and to numbers once the GPU is lost", () => {
    expect(chooseRenderer({ webgl2: true, tray: "untried" })).toBe("webgl");
    expect(chooseRenderer({ webgl2: true, tray: "ready" })).toBe("webgl");
    expect(chooseRenderer({ webgl2: false, tray: "untried" })).toBe("css");
    expect(chooseRenderer({ webgl2: true, tray: "unsupported" })).toBe("css");
    expect(chooseRenderer({ webgl2: true, tray: "lost" })).toBe("numbers");
  });
});
