import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import { NestedItem, NestedList, NestedRow } from "./nested-list";

describe("NestedList", () => {
  it("holds an open row's children in a recessed, unplated well", () => {
    render(
      <NestedList label="Marketplace locations">
        <NestedItem>Fletcher</NestedItem>
      </NestedList>
    );
    const list = screen.getByRole("list", { name: "Marketplace locations" });
    expect(list).toHaveAttribute("data-nested");
    expect(list).not.toHaveAttribute("data-metal");
    expect(list).toHaveClass("shadow-well", "border-l", "border-brass-dim");
    expect(screen.getByRole("listitem")).toHaveTextContent("Fletcher");
  });

  it("opens a child in place, its content a step further in", async () => {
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
  });
});
