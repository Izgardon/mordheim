import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import BadgePopover from "./BadgePopover";

vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => true }));

// William, 7 Dec 2026: "on warband page for instance I click a medal to read it, click in empty
// space to close it then that minimises the expanded unit card"
describe("a badge's sheet on a phone", () => {
  it("closes on a tap outside it and leaves the card that holds it alone", () => {
    const cardHead = vi.fn();
    render(
      <div onClick={cardHead}>
        <BadgePopover
          kicker="Konrad Adler"
          name="First Blood"
          label="First Blood"
          badge="medal"
          bare
          titled
        >
          <p>The battle's first enemy taken out of action.</p>
        </BadgePopover>
      </div>
    );
    fireEvent.click(screen.getByRole("button", { name: "First Blood" }));
    cardHead.mockClear();
    expect(screen.getByRole("dialog", { name: "First Blood" })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("surface-scrim"));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cardHead).not.toHaveBeenCalled();
  });
});
