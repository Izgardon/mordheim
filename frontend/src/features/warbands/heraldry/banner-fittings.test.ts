import { describe, expect, it } from "vitest";

import { chain, chaosStar, skull } from "./banner-fittings";

describe("the banner fittings' drawings", () => {
  it("draws the Chaos star as eight arrows, one closed outline", () => {
    const star = chaosStar(60, -4, 10);
    expect(star).toMatch(/^M.*Z$/);
    // six points to an arm: the corner it shares, the shaft, the head's wings and its tip
    expect(star.split("L")).toHaveLength(48);
    expect(star).toContain("60 -14"); // its top arm's tip
  });

  it("draws a skull with its eyes and nose to cut, and a chain of links in turn", () => {
    expect(skull(60, -5.5, 13).match(/M/g)).toHaveLength(4); // the crown and jaw, two eyes, a nose
    const links = chain(0, 9, 30);
    expect(links.match(/a1\.7/g)).toHaveLength(6); // three links face on, each two arcs
    expect(links.match(/v5/g)).toHaveLength(2); // two edge on
  });
});
