import { describe, expect, it } from "vitest";

import { BANNER_ART } from "./banner-art";
import { bannerColour, sigilColour } from "./colours";
import { BANNER_SHAPES, SIGIL_GROUPS, SIGILS, heraldryOf, isSigil, sigilIcon } from "./heraldry";

describe("a warband's heraldry", () => {
  it("offers the server's fourteen shapes and eighty-one sigils, each a Game Icon", () => {
    expect(BANNER_SHAPES).toHaveLength(14);
    expect(SIGILS).toHaveLength(81);
    expect(SIGIL_GROUPS.map((group) => group.name)).toEqual([
      "Beasts",
      "Death",
      "Arms",
      "Faith",
      "Nature",
    ]);
    for (const { key } of BANNER_SHAPES) {
      expect(BANNER_ART[key].cloth).toMatch(/^M.*Z$/);
    }
    for (const { key } of SIGILS) expect(sigilIcon(key).name).toMatch(/^Gi[A-Z]/);
    expect(new Set(SIGILS.map((sigil) => sigil.key)).size).toBe(81);
    // No two sigils share a drawing.
    expect(new Set(SIGILS.map(({ key }) => sigilIcon(key))).size).toBe(81);
  });

  it("reads no banner until one is raised", () => {
    expect(heraldryOf({ banner: "", sigil: "rat" })).toBeNull();
    expect(heraldryOf({})).toBeNull();
    expect(heraldryOf({ banner: "toString" })).toBeNull();
    expect(isSigil("constructor")).toBe(false);
  });

  it("reads a raised banner, its sigil bone unless coloured", () => {
    expect(heraldryOf({ banner: "gonfalon", sigil: "rat", sigil_color: "" })).toEqual({
      shape: "gonfalon",
      sigil: "rat",
      sigilColour: "#f2e7d2",
    });
    expect(heraldryOf({ banner: "oriflamme", sigil: "", sigil_color: "#FFFFFF" })).toEqual({
      shape: "oriflamme",
      sigil: null,
      sigilColour: "#ffffff",
    });
    expect(sigilColour("not a colour")).toBe("#f2e7d2");
  });

  it("dyes the field its colour, the model's default reading as the theme's accent", () => {
    expect(bannerColour("#1F3A93")).toBe("#1f3a93");
    expect(bannerColour("#2e8555")).toBe("var(--color-accent)");
    expect(bannerColour(null)).toBe("var(--color-accent)");
  });
});
