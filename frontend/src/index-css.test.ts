import { describe, expect, it } from "vitest";

import stylesheet from "@/index.css?raw";
import forge from "@/styles/forge/forge.css?raw";
import manifest from "../public/manifest.webmanifest?raw";
import indexHtml from "../index.html?raw";

/** A rule's body among the theme's tokens (the base layer). */
const block = (selector: string) =>
  stylesheet
    .slice(stylesheet.indexOf("@layer base"))
    .match(new RegExp(`\\n  ${selector} \\{([\\s\\S]*?)\\n  \\}`))?.[1] ?? "";
const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG's contrast ratio. */
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
/** A token's hex value among the theme's tokens. */
const token = (name: string) =>
  block(":root").match(new RegExp(`${name}: (#[0-9a-f]{6});`))?.[1] ?? "";

describe("global stylesheet", () => {
  it("loads no font from mordheimer.net (it 404s, and its licence is unknown) (BUG-60)", () => {
    expect(stylesheet).not.toMatch(/mordheimer\.net/);
    expect(stylesheet).not.toMatch(/@font-face/);
  });

  it("loads its fonts from the build, never from Google, so an installed app has them offline", () => {
    expect(stylesheet).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    expect(stylesheet).toMatch(/@import "@fontsource\/eb-garamond\/400\.css";/);
    expect(stylesheet).toMatch(/@import "@fontsource\/cinzel\/700\.css";/);
    expect(stylesheet).toMatch(/--font-body: "EB Garamond",/);
    expect(stylesheet).toMatch(/--font-heading: "Cinzel",/);
  });

  // Forge (William, 6 Dec 2026): every number in the book serif's tabular figures, so stat lines
  // and table columns line up
  it("sets every number in lining, tabular figures", () => {
    expect(stylesheet).toMatch(/--font-mono: var\(--font-body\);/);
    expect(stylesheet).toMatch(/font-variant-numeric: lining-nums tabular-nums;/);
  });

  it("keeps every text token AA on every ground, and control borders 3:1", () => {
    const grounds = ["page", "rail", "bar", "panel", "surface", "raised"].map((name) =>
      token(`--color-${name}`)
    );
    const texts = [
      "ink",
      "head",
      "text2",
      "muted",
      "faint",
      "accent-text",
      "danger",
      "title",
      "subtitle",
      "prose",
    ].map((name) => token(`--color-${name}`));

    for (const ground of grounds) {
      expect(ground).toMatch(/^#/);
      for (const text of [...texts, token("--brass")]) {
        expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(token("--color-strong"), ground)).toBeGreaterThanOrEqual(3);
    }
  });

  // William, 6 Dec 2026: "Go with b, forge ember ... let's drop the green too for it"
  it("letters the ember key AA on every stop of its fills, and the cold one too", () => {
    const stops = (fill: string) =>
      stylesheet.match(new RegExp(`${fill}: ([\\s\\S]*?);`))?.[1].match(/#[0-9a-f]{6}/g) ?? [];
    const ember = ["--fill-ember", "--fill-ember-hover", "--fill-ember-press"].flatMap(stops);

    expect(ember.length).toBeGreaterThanOrEqual(8);
    for (const stop of ember) {
      expect(contrast(token("--color-on-ember"), stop)).toBeGreaterThanOrEqual(4.5);
    }
    const cold = stops("--fill-cold");
    expect(cold).toHaveLength(2);
    for (const stop of cold) {
      expect(contrast(token("--color-muted"), stop)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // William, 7 Dec 2026: "make the unit cards clearer between heroes, hench and hired swords",
  // then "go with A and 1": a metal per kind, lettering the marker and type line
  it("letters each unit kind's metal AA on every ground and on a hero's brass band", () => {
    const metals = ["brass", "steel", "copper", "silver"];
    const band = stylesheet.match(/--fill-brass-band: ([^;]*);/)?.[1].match(/#[0-9a-f]{6}/g) ?? [];
    const grounds = [
      ...["page", "rail", "bar", "panel", "surface", "raised"].map((name) =>
        token(`--color-${name}`)
      ),
      ...band,
    ];

    expect(band.length).toBeGreaterThanOrEqual(2);
    for (const metal of metals) {
      const text = token(`--color-metal-${metal}`);
      expect(text).toMatch(/^#/);
      expect(token(`--color-edge-${metal}`)).toMatch(/^#/);
      expect(token(`--color-rim-${metal}`)).toMatch(/^#/);
      for (const ground of grounds) expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
    }
    // the name on the band is the card's head colour
    for (const ground of band) {
      expect(contrast(token("--color-head"), ground)).toBeGreaterThanOrEqual(4.5);
    }
    // each metal's rivets and corner plates are drawn
    for (const metal of metals) {
      expect(forge).toContain(`[data-kind-metal="${metal}"] {`);
      expect(forge).toContain(`url("./corners-${metal}.svg")`);
    }
  });

  it("stands the ember (the focus ring, the selected mark) 3:1 from every ground", () => {
    for (const name of ["page", "rail", "bar", "panel", "surface", "raised"]) {
      expect(contrast(token("--ember"), token(`--color-${name}`))).toBeGreaterThanOrEqual(3);
    }
    expect(block(":root")).toMatch(/--ring: 26 70% 51%; \/\* ember/);
  });

  // William, 6 Dec 2026, of After the battle: "isn't as intense as it needs to be. Unsure if full
  // orange is the answer though": the attention trims letter in ember-hi, never on an ember fill
  it("letters what wants your attention in ember AA on every ground", () => {
    for (const name of ["page", "rail", "bar", "panel", "surface", "raised"]) {
      expect(contrast(token("--ember-hi"), token(`--color-${name}`))).toBeGreaterThanOrEqual(4.5);
    }
    expect(token("--ember-line")).toMatch(/^#/);
  });

  it("holds no green: the selection mark is the ember", () => {
    const greens = (`${stylesheet}${forge}`.match(/#[0-9a-f]{6}/gi) ?? []).filter((hex) => {
      const [r, g, b] = channels(hex.toLowerCase());
      return g > r + 0.08 && g > b + 0.08;
    });
    expect(greens).toEqual([]);
  });

  it("colours the browser bar, the first paint and the installed app with the page's one colour", () => {
    const page = block(":root").match(/--color-page: (#[0-9a-f]{6});/)?.[1];

    expect(page).toBeTruthy();
    expect(indexHtml).toContain(`<meta name="theme-color" content="${page}" />`);
    expect(indexHtml).toContain(`background: ${page};`);
    expect(JSON.parse(manifest)).toMatchObject({ theme_color: page, background_color: page });
  });

  it("defines the design tokens once, dark only (there is no light theme)", () => {
    const tokens = block(":root");

    expect(tokens).toMatch(/--color-accent-hi:/);
    expect(tokens).toMatch(/--background:/);
    expect(tokens).toMatch(/color-scheme: dark;/);
    expect(stylesheet).not.toMatch(/data-theme/);
  });

  /**
   * William, 18 Nov 2026, from his phone: "our dropdowns, the arrow is too close to the right hand
   * side can we add some padding". A browser pins its own arrow to the right edge whatever padding
   * the select carries, so the stylesheet draws the chevron itself, off the edge, for every native
   * select in the app at once.
   */
  it("recesses a field once: a bare input inside a box that draws the field gets no well of its own", () => {
    const rule =
      stylesheet.match(
        /(input:not\(\[type="checkbox"\]\)[\s\S]*?)\{\s*box-shadow: var\(--shadow-well\);/
      )?.[1] ?? "";
    expect(rule).toMatch(/:not\(\.bg-transparent\)/);
  });

  it("draws every native select's chevron itself, clear of the right edge", () => {
    const rule =
      stylesheet.match(/\nselect:not\(\[multiple\]\):not\(\[size\]\) \{([\s\S]*?)\n\}/)?.[1] ?? "";

    expect(rule).toMatch(/\n {2}appearance: none;/);
    expect(rule).toMatch(/background-position: right 0.75rem center;/);
    // room for the chevron, so the longest option can't run under it
    expect(rule).toMatch(/padding-right: 2rem;/);
    expect(rule).toContain("data:image/svg+xml");
  });
});
