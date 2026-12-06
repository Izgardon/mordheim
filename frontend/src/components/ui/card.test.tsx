import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Card } from "./card";

describe("Card", () => {
  // Forge (William, 6 Dec 2026): rivets on a card, iron plates on a big panel and the open card
  it("is riveted, or plated when it is a big panel, with no gem", () => {
    const { rerender } = render(<Card aria-label="Card" />);
    const card = screen.getByLabelText("Card");
    expect(card).toHaveAttribute("data-metal", "rivets");

    rerender(<Card aria-label="Card" plate />);
    expect(card).toHaveAttribute("data-metal", "plate");
    expect(card.querySelector("[data-gem]")).toBeNull();
  });

  it("open, is plated and brass-edged with a wyrdstone at its crown", () => {
    render(<Card aria-label="Card" expanded />);
    const card = screen.getByLabelText("Card");

    expect(card).toHaveAttribute("data-metal", "plate");
    expect(card).toHaveClass("border-brass-deep");
    expect(card.querySelector("[data-gem]")).not.toBeNull();
  });
});
