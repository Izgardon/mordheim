import { describe, expect, it } from "vitest";

import { cleanCode } from "./workshop-queries";

// William, 10 Dec 2026: "Does it need both copy buttons?": the one left copies the link, so an
// import reads a pasted link as its code
describe("cleanCode", () => {
  it("reads a typed code case-blind, spaces and dashes ignored", () => {
    expect(cleanCode(" xcdt-8wzq ")).toBe("XCDT8WZQ");
  });

  it("reads a shared page's link as its code", () => {
    expect(cleanCode("https://thechronicler.co.uk/w/XCDT8WZQ")).toBe("XCDT8WZQ");
    expect(cleanCode("thechronicler.co.uk/l/xcdt8wzq/?ref=discord")).toBe("XCDT8WZQ");
  });
});
