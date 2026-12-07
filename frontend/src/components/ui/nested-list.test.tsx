import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import { NestedItem, NestedList, NestedRow } from "./nested-list";

describe("NestedList", () => {
  it("holds an open row's children in an unplated well out to its parent's edges", () => {
    render(
      <NestedList label="Marketplace locations">
        <NestedItem>Fletcher</NestedItem>
      </NestedList>
    );
    const list = screen.getByRole("list", { name: "Marketplace locations" });
    expect(list).toHaveAttribute("data-nested");
    expect(list).not.toHaveAttribute("data-metal");
    // out to the edges its container names, a hairline over it and no thread of its own (the
    // parent's open band is the thread: William, 7 Dec 2026, "reduce the loss of width")
    expect(list).toHaveClass("-ml-[var(--nest-l,0px)]", "-mr-[var(--nest-r,0px)]", "border-t");
    expect(list).not.toHaveClass("border-l");
    expect(screen.getByRole("listitem")).toHaveTextContent("Fletcher");
  });

  it("opens a child in place, its content full width under its row", async () => {
    const user = setupUser();
    const onToggle = vi.fn();
    const { rerender } = render(
      <NestedList>
        <NestedRow open={false} onToggle={onToggle} name="Fletcher" sub="1 hero">
          Pay 5 gold crowns.
        </NestedRow>
      </NestedList>
    );
    const row = screen.getByRole("button", { name: /Fletcher/ });
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Pay 5 gold crowns.")).toBeNull();
    await user.click(row);
    expect(onToggle).toHaveBeenCalledOnce();

    rerender(
      <NestedList>
        <NestedRow open onToggle={onToggle} name="Fletcher" sub="1 hero">
          Pay 5 gold crowns.
        </NestedRow>
      </NestedList>
    );
    expect(row).toHaveAttribute("aria-expanded", "true");
    const body = screen.getByText("Pay 5 gold crowns.");
    expect(body).toHaveAttribute("data-nested-open");
    expect(body.closest("[data-metal]")).toBeNull();
    // no second indent: the content keeps the row's own side padding, and no thread or margin
    // of its own; the open child is lit instead
    for (const pad of ["pl-3", "pr-3", "min-[960px]:pl-5", "min-[960px]:pr-4"]) {
      expect(body).toHaveClass(pad);
      expect(row).toHaveClass(pad);
    }
    expect(body.className).not.toMatch(/\b(ml|mr|border-l)-/);
    expect(body.closest("li")).toHaveClass("before:bg-brass-hi");
  });
});
