import { describe, expect, it } from "vitest";

import { Pen, pointsPath } from "./pen";

describe("the drawing's pen", () => {
  it("writes a shape's first point where it is and the rest as steps", () => {
    expect(
      pointsPath(
        [
          { x: 10, y: 20 },
          { x: 12.04, y: 18 },
          { x: 10, y: 18 },
        ],
        true
      )
    ).toBe("M10 20l2-2-2 0z");
  });

  it("gathers each ink's shapes into one path", () => {
    const pen = new Pen();
    pen.line("line", [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ]);
    pen.line("line", [
      { x: 1, y: 1 },
      { x: 1, y: 6 },
    ]);
    pen.line("lineBold", [{ x: 0, y: 0 }]);
    expect(pen.paths()).toEqual({ line: "M0 0l5 0M1 1l0 5" });
  });
});
