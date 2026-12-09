import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { Odometer } from "./odometer";

afterEach(() => vi.restoreAllMocks());

const Gold = ({ value }: { value: number }) => (
  <p data-testid="gold">
    <Odometer value={value} /> gc
  </p>
);

describe("Odometer", () => {
  it("is the plain number at rest, and at once when nothing animates", () => {
    const { rerender } = render(<Gold value={98} />);
    expect(screen.getByTestId("gold")).toHaveTextContent(/^98 gc$/);

    rerender(<Gold value={102} />);
    expect(screen.getByTestId("gold")).toHaveTextContent(/^102 gc$/);
    expect(screen.getByText("102 gc")).toBeInTheDocument();
  });

  it("rolls the changed digits, read once by a screen reader, then settles", () => {
    pretendAnimating("plate-odometer");
    const { rerender } = render(<Gold value={98} />);
    rerender(<Gold value={108} />);

    const gold = screen.getByTestId("gold");
    // the moving digits are hidden; the number itself sits in a visually hidden copy
    expect(gold.querySelector(".sr-only")).toHaveTextContent("108");
    expect(gold.querySelector('[aria-hidden="true"]')).not.toBeNull();
    const strips = gold.querySelectorAll<HTMLElement>(".motion-odo-strip");
    // 9 → 0 rolls; 8 stays put; the new 1 rolls from 0
    expect(strips).toHaveLength(2);
    expect(strips[1].style.getPropertyValue("--odo-from")).toBe("-90%");
    expect(strips[1].style.getPropertyValue("--odo-to")).toBe("0%");

    act(() => {
      fireEvent.animationEnd(strips[1]);
    });
    expect(gold.querySelector(".motion-odo-strip")).toBeNull();
    expect(gold).toHaveTextContent(/^108 gc$/);
  });
});
