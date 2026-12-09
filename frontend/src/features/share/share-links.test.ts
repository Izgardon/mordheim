import { describe, expect, it } from "vitest";

import { shareLink, sharedPath } from "./share-links";

describe("share links", () => {
  it("opens a warband at /w/ and a list at /l/", () => {
    expect(sharedPath("warband", "ABCD2345")).toBe("/w/ABCD2345");
    expect(sharedPath("list", "ABCD2345")).toBe("/l/ABCD2345");
  });

  it("is the site's own address", () => {
    expect(shareLink("warband", "ABCD2345", "https://thechronicler.co.uk")).toBe(
      "https://thechronicler.co.uk/w/ABCD2345"
    );
    expect(shareLink("list", "ABCD2345")).toBe(`${window.location.origin}/l/ABCD2345`);
  });
});
