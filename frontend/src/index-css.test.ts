import { describe, expect, it } from "vitest";

import stylesheet from "@/index.css?raw";

const block = (selector: string) =>
  stylesheet.match(new RegExp(`\\n  ${selector} \\{([\\s\\S]*?)\\n  \\}`))?.[1] ?? "";
describe("global stylesheet", () => {
  it("loads no font from mordheimer.net (it 404s, and its licence is unknown) (BUG-60)", () => {
    expect(stylesheet).not.toMatch(/mordheimer\.net/);
    expect(stylesheet).not.toMatch(/@font-face/);
  });

  it("loads its fonts from the build, never from Google, so an installed app has them offline", () => {
    expect(stylesheet).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    expect(stylesheet).toMatch(/@import "@fontsource-variable\/fraunces\/opsz\.css";/);
    expect(stylesheet).toMatch(/@import "@fontsource\/manrope\/400\.css";/);
    expect(stylesheet).toMatch(/@import "@fontsource\/space-mono\/700\.css";/);
    expect(stylesheet).toMatch(/--font-heading: "Fraunces Variable",/);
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
