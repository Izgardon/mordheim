import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import StickyStrip from "./StickyStrip";

type Watch = (entries: { isIntersecting: boolean }[]) => void;
let watch: Watch = () => undefined;

afterEach(() => vi.unstubAllGlobals());

// William, 10 Dec 2026: "the black bar looks weird as not full width"
describe("StickyStrip", () => {
  it("is clear at the top of the page and takes the page's colour once it sticks", () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: Watch) {
          watch = callback;
        }
        observe() {}
        disconnect() {}
      }
    );
    render(<StickyStrip>strip</StickyStrip>);
    const strip = screen.getByText("strip");
    expect(strip).not.toHaveClass("bg-page");

    act(() => watch([{ isIntersecting: false }]));
    expect(strip).toHaveClass("bg-page");

    act(() => watch([{ isIntersecting: true }]));
    expect(strip).not.toHaveClass("bg-page");
  });
});
