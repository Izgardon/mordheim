import { act, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";

import { AppToaster } from "./toaster";

/** How many classes, attributes and pseudo-classes a selector weighs (ids and types never occur here). */
function weight(selector: string) {
  return (selector.match(/\[[^\]]*\]|\.[\w-]+|:(?!:)[\w-]+/g) ?? []).length;
}

/** The heaviest of sonner's own rules that paint a toast button's text or background. */
function sonnerButtonWeight(part: "[data-button]" | "[data-cancel]") {
  let heaviest = 0;
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const paints = /(^|;)\s*(color|background)/.test(rule.style.cssText);
      if (!paints) continue;
      for (const selector of rule.selectorText.split(",")) {
        if (selector.includes(part)) heaviest = Math.max(heaviest, weight(selector));
      }
    }
  }
  return heaviest;
}

/** A class written `[&&&&]:x` weighs as many classes as it has ampersands (a plain one, one). */
function classWeights(button: HTMLElement) {
  return Array.from(button.classList).map((name) => name.match(/\[(&+)\]:/)?.[1].length ?? 1);
}

describe("AppToaster", () => {
  // the installed iPhone app draws the page under the status bar, which hid a toast's top
  it("keeps a phone's toasts below the status bar and the notch", async () => {
    const { container } = render(<AppToaster />);
    act(() => {
      toast("Kill logged.");
    });
    const toaster = await vi.waitFor(() => {
      const found = container.ownerDocument.querySelector<HTMLElement>("[data-sonner-toaster]");
      if (!found) throw new Error("no toaster yet");
      return found;
    });
    expect(toaster.style.getPropertyValue("--mobile-offset-top")).toContain("safe-area-inset-top");
  });

  // "A new version is ready." showed Reload as a blank bone block: sonner's own button rule, as heavy
  // as our classes and inserted after our stylesheet, painted it the toast's text colour on the
  // toast's text colour
  it("letters its action and cancel buttons over sonner's own colours", async () => {
    render(<AppToaster />);
    act(() => {
      toast("A new version is ready.", {
        action: { label: "Reload", onClick: () => undefined },
        cancel: { label: "Later", onClick: () => undefined },
      });
    });
    const reload = await screen.findByRole("button", { name: "Reload" });
    const later = screen.getByRole("button", { name: "Later" });
    for (const [button, part] of [
      [reload, "[data-button]"],
      [later, "[data-cancel]"],
    ] as const) {
      const sonner = sonnerButtonWeight(part);
      expect(sonner).toBeGreaterThan(0);
      for (const heavy of classWeights(button)) expect(heavy).toBeGreaterThan(sonner);
      expect(button.className).toMatch(/:text-(ink|accent-text)\b/);
      expect(button.className).toMatch(/:bg-fill-iron\b/);
    }
  });
});
