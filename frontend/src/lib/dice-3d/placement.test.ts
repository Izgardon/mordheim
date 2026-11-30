import { describe, expect, it } from "vitest";

import { freeInsets } from "./placement";

describe("freeInsets", () => {
  const view = { width: 1280, height: 860 };

  it("gives the dice the page left of a drawer, or above a bottom sheet", () => {
    expect(freeInsets(view, { left: 830, top: 0 })).toEqual({ right: 450, bottom: 0 });
    expect(freeInsets(view, { left: 0, top: 500 })).toEqual({ right: 0, bottom: 360 });
  });

  it("gives them the whole screen with no panel, a centred dialog or a panel leaving no room", () => {
    expect(freeInsets(view, null)).toEqual({ right: 0, bottom: 0 });
    expect(freeInsets(view, { left: 340, top: 120 })).toEqual({ right: 0, bottom: 0 });
    expect(freeInsets({ width: 390, height: 844 }, { left: 0, top: 40 })).toEqual({
      right: 0,
      bottom: 0,
    });
  });
});
