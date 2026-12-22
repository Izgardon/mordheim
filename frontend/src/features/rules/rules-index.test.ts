import { describe, expect, it } from "vitest";

import { rulesTabs } from "./data/rules-content";
import { ruleEntries, ruleMatches } from "./rules-index";

const entry = (id: string) => {
  const found = ruleEntries().find((each) => each.id === id);
  if (!found) throw new Error(`No rule ${id}`);
  return found;
};
const parsed = (html: string) => new DOMParser().parseFromString(html, "text/html");
/** A 1 to 10 chart's score at a row and a column. */
const score = (html: string, row: number, column: number) =>
  parsed(html).querySelectorAll("tbody tr")[row - 1].children[column].textContent;

describe("the bundled rulebook", () => {
  // the pictures pointed at another site (gone, and refused by the CSP), and so did the links
  it("holds no picture and links only to mordheimer pages that exist", () => {
    const links: string[] = [];
    for (const tab of rulesTabs) {
      const doc = parsed(tab.content);
      expect(doc.querySelectorAll("img")).toHaveLength(0);
      links.push(...[...doc.querySelectorAll("a")].map((link) => link.getAttribute("href") ?? ""));
    }
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href).toMatch(/^https:\/\/mordheimer\.net\/docs\//);
  });

  it("gives the To Hit chart as a table", () => {
    const { html } = entry("close-combat-hitting-the-enemy");
    expect(score(html, 3, 2)).toBe("3");
    expect(score(html, 3, 6)).toBe("4");
    expect(score(html, 3, 7)).toBe("5");
  });

  it("gives the wound chart wherever the text sends the reader to it", () => {
    for (const id of [
      "shooting-wound-chart",
      "close-combat-roll-to-wound",
      "wounds-and-injuries-roll-to-wound",
    ]) {
      const { html } = entry(id);
      expect(score(html, 3, 3)).toBe("4");
      expect(score(html, 4, 7)).toBe("6");
      expect(score(html, 4, 8)).toBe("–");
    }
  });

  it("lists critical hits, with the tables by weapon", () => {
    for (const id of ["shooting-critical-hits", "wounds-and-injuries-critical-hits"]) {
      const rule = entry(id);
      expect(parsed(rule.html).querySelectorAll("table")).toHaveLength(6);
      expect(ruleMatches(rule, "Master strike")).toBe(true);
      expect(ruleMatches(rule, "Bladestorm")).toBe(true);
    }
  });

  it("has the words its source lost", () => {
    expect(entry("close-combat-fighting-with-two-weapons").text).toContain("such as frenzy, have");
    expect(ruleEntries().some((each) => each.text.includes("require a fear test to engage"))).toBe(
      true
    );
  });
});
