import { describe, expect, it } from "vitest";

import motion from "@/styles/motion.css?raw";

const reduced = motion.slice(motion.indexOf("@media (prefers-reduced-motion: reduce)"));
const rules = motion.slice(0, motion.indexOf("@media (prefers-reduced-motion: reduce)"));

describe("the iron plate's motion", () => {
  it("names every timing as a token, never a bare number in a rule", () => {
    const uses = [...rules.matchAll(/(?:animation|transition):([^;]+);/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    // sonner's box-shadow keeps its own 200ms; everything else reads a --dur token
    for (const use of uses) {
      expect(use.replace(/box-shadow 200ms/, "")).not.toMatch(/\d+m?s\b/);
    }
  });

  it("defines every keyframe it plays", () => {
    const played = new Set(
      [...motion.matchAll(/\b(plate-[a-z-]+)\s+var\(--dur/g)].map((m) => m[1])
    );
    played.add("plate-odometer");
    for (const name of played) expect(motion).toContain(`@keyframes ${name} {`);
  });

  // a reader who asks for reduced motion gets none of it: everything changes at once
  it("stills every move for reduced motion", () => {
    for (const selector of [
      ".motion-key",
      "svg.lucide-chevron-down",
      ".motion-fold[data-fold]",
      ".motion-fold[data-fold] > .motion-fold-clip",
      "[data-surface][data-state]",
      "[data-surface-scrim][data-state]",
      "[data-surface-pane][data-pushing]",
      "[data-gem][data-plate-travel]",
      ".motion-odo-strip",
      ".strike-run",
      ".strike-run *",
      ".strike-tick",
    ]) {
      expect(reduced).toContain(selector);
    }
    expect(reduced).toMatch(/animation: none;/);
    expect(reduced).toMatch(/transition: none;/);
  });
});
