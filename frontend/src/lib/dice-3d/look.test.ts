import { describe, expect, it } from "vitest";

import { DEFAULT_DICE_COLOR, diceLook, hexColour } from "./look";

describe("diceLook", () => {
  it("takes the warband's dice colour, with labels that read on it", () => {
    expect(diceLook("#1f3a93", "#e49a58")).toMatchObject({ body: "#1f3a93", label: "#f8eedb" });
    expect(diceLook("#f5e6c8", "#e49a58")).toMatchObject({ body: "#f5e6c8", label: "#1c1209" });
  });

  it("takes the theme's accent when the warband has none, or the colour no screen sets", () => {
    expect(diceLook(null, "#e49a58").body).toBe("#e49a58");
    expect(diceLook(DEFAULT_DICE_COLOR, " #8f3d1b ").body).toBe("#8f3d1b");
    expect(diceLook("not a colour", "#8f3d1b").body).toBe("#8f3d1b");
  });

  it("reads short and alpha hex colours as six digits", () => {
    expect(hexColour("#AbC")).toBe("#aabbcc");
    expect(hexColour("#11223344")).toBe("#112233");
    expect(hexColour("red")).toBeNull();
  });
});
