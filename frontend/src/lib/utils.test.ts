import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("keeps a theme fill over a background colour, and replaces one fill with another", () => {
    expect(cn("bg-surface", "bg-fill-iron")).toBe("bg-surface bg-fill-iron");
    expect(cn("bg-fill-iron", "bg-fill-brass")).toBe("bg-fill-brass");
  });

  it("treats the theme's shadows as shadows", () => {
    expect(cn("shadow-key", "shadow-none")).toBe("shadow-none");
    expect(cn("shadow-[0_1px_0_#000]", "shadow-plate")).toBe("shadow-plate");
  });
});
