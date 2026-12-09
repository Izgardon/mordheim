import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  describeList,
  describeWarband,
  escapeHtml,
  sharePage,
  summaryHtml,
} from "./_share-head.js";

const INDEX = readFileSync(join(process.cwd(), "index.html"), "utf8");

const unit = (name, unit_type = "") => ({ name, unit_type });
const WARBAND = {
  kind: "warband",
  share_code: "8ZE7Y3HD",
  name: "The Black Eagles",
  warband_type: "Reiklanders",
  cost: 487,
  heroes: [unit("Konrad", "Mercenary Captain"), unit("Ott")],
  henchmen_groups: [unit("Bowmen", "Marksman")],
  hirelings: [unit("Grukk", "Ogre Bodyguard")],
};
const LIST = {
  kind: "list",
  share_code: "NIGHTW22",
  name: "Night Watch",
  gold: 500,
  types: [{ name: "Reiklanders" }],
  fighters: [
    { kind: "hero", name: "Captain" },
    { kind: "henchman", name: "Warrior", plural: "Warriors" },
  ],
};

describe("a shared page's head", () => {
  it("words a warband and a list plainly", () => {
    expect(describeWarband(WARBAND)).toBe(
      "Reiklanders warband · 2 heroes, 1 henchmen group, 1 hired sword · 487 gc"
    );
    expect(describeWarband({ ...WARBAND, warband_type: null, hirelings: [] })).toBe(
      "Warband · 2 heroes, 1 henchmen group · 487 gc"
    );
    expect(describeList(LIST)).toBe(
      "Warband list for Reiklanders · 1 hero, 1 henchmen · 500 gc to start"
    );
  });

  it("names the warband in the title, description, address and preview", () => {
    const page = sharePage(INDEX, "warband", WARBAND);
    expect(page).toContain("<title>The Black Eagles · Mordheim Chronicler</title>");
    expect(page).toContain(
      '<link rel="canonical" href="https://thechronicler.co.uk/w/8ZE7Y3HD" />'
    );
    expect(page).toContain(
      '<meta property="og:url" content="https://thechronicler.co.uk/w/8ZE7Y3HD" />'
    );
    expect(page).toContain(
      '<meta property="og:title" content="The Black Eagles · Mordheim Chronicler" />'
    );
    const line = "Reiklanders warband · 2 heroes, 1 henchmen group, 1 hired sword · 487 gc";
    expect(page).toContain(`<meta name="description" content="${line}" />`);
    expect(page).toContain(`<meta property="og:description" content="${line}" />`);
    expect(page).toContain('content="https://thechronicler.co.uk/og-image.png"'); // the picture stays
    expect(page.match(/<title>/g)).toHaveLength(1);
    expect(page.match(/name="description"/g)).toHaveLength(1);
  });

  it("puts a plain summary in the root for crawlers", () => {
    const page = sharePage(INDEX, "list", LIST);
    expect(page).toContain("https://thechronicler.co.uk/l/NIGHTW22");
    expect(page).toContain(
      '<div id="root"><main><h1>Night Watch</h1><p>Warband list for Reiklanders · 1 hero, 1 henchmen · 500 gc to start</p><h2>Heroes</h2><ul><li>Captain</li></ul><h2>Henchmen</h2><ul><li>Warriors</li></ul></main></div>'
    );
    expect(summaryHtml("warband", WARBAND)).toContain(
      "<li>Konrad (Mercenary Captain)</li><li>Ott</li>"
    );
  });

  it("escapes everything a player wrote", () => {
    const sly = { ...WARBAND, name: '"><script>alert(1)</script>', heroes: [unit("<b>Bold</b>")] };
    const page = sharePage(INDEX, "warband", sly);
    expect(page).not.toContain("<script>alert(1)</script>");
    expect(page).toContain("&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(page).toContain("<li>&lt;b&gt;Bold&lt;/b&gt;</li>");
    expect(escapeHtml('Ott\'s & "Co"')).toBe("Ott&#39;s &amp; &quot;Co&quot;");
  });
});
