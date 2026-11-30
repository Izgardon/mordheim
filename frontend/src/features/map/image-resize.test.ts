import { describe, expect, it } from "vitest";

import { fitWithin } from "./image-resize";

describe("a map picture's size", () => {
  it("keeps a small picture as it is", () => {
    expect(fitWithin(1200, 800)).toEqual({ width: 1200, height: 800 });
  });

  it("shrinks a large one to 2048 px on its longer side, keeping its shape", () => {
    expect(fitWithin(4096, 2048)).toEqual({ width: 2048, height: 1024 });
    expect(fitWithin(1000, 5000)).toEqual({ width: 410, height: 2048 });
  });
});
