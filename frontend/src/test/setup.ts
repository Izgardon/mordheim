// other
import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";
import { vi } from "vitest";

// findBy* and waitFor give a page 5 s, not 1 s: a busy machine (the gates beside other agents' runs) otherwise times
// out the heavier pages' first render while nothing is wrong.
configure({ asyncUtilTimeout: 5000 });

if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

// jsdom has no layout: Radix measures its popups with ResizeObserver, and the pages scroll rows
// into view.
if (!("ResizeObserver" in window)) {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(window, "ResizeObserver", {
    configurable: true,
    writable: true,
    value: ResizeObserverStub,
  });
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}
// Radix's select captures the pointer on its trigger, which jsdom doesn't implement.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
}

// Dice on the screen (lib/dice-3d) are decoration with its own tests: elsewhere a roll throws
// nothing, so no test waits on an overlay or a lazy chunk. A test of a roll asserts `showRoll`.
vi.mock("@/lib/dice-3d", () => ({ showRoll: vi.fn(), setOwnDiceColour: vi.fn() }));
