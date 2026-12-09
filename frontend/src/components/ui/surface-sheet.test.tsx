/**
 * A phone's sheet spans the screen whatever width its caller gives the drawer it is on the web
 * (William, 9 Dec 2026: the add and edit forms moved to side panels "are now broken on mobile").
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SidePanel } from "./side-panel";

vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => true }));

describe("A side panel on a phone", () => {
  it("is a sheet as wide as the screen, whatever width the web's drawer asks for", () => {
    render(
      <SidePanel
        open
        onOpenChange={() => undefined}
        title="Add wargear"
        className="w-[760px] max-w-[720px]"
      >
        <input aria-label="Name" />
      </SidePanel>
    );

    const sheet = screen.getByRole("dialog");
    expect(sheet).toHaveAttribute("data-surface", "sheet");
    expect(sheet.className).not.toMatch(/w-\[760px\]|max-w-\[720px\]/);
    expect(sheet).toHaveClass("w-auto", "max-w-none");
  });

  it("gives its header actions a line of their own under the title, the × beside the title", () => {
    render(
      <SidePanel
        open
        onOpenChange={() => undefined}
        title="Edit wargear"
        actions={<button type="button">Remove</button>}
      >
        <input aria-label="Name" />
      </SidePanel>
    );

    const remove = screen.getByRole("button", { name: "Remove" });
    const close = screen.getByRole("button", { name: /close/i });
    expect(remove.closest("[data-surface-actions]")).not.toBeNull();
    expect(close.closest("[data-surface-actions]")).toBeNull();
  });
});
