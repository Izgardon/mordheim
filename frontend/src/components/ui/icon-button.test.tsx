import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { IconButton } from "./icon-button";

describe("IconButton", () => {
  it("gives an icon button a 44 px square and its label", () => {
    render(
      <IconButton aria-label="Dice roller">
        <svg aria-hidden="true" />
      </IconButton>
    );

    const button = screen.getByRole("button", { name: "Dice roller" });
    expect(button).toHaveClass("h-11", "w-11");
  });

  it("is a forged iron stud by default, and no box when plain", () => {
    render(
      <>
        <IconButton aria-label="More">
          <svg aria-hidden="true" />
        </IconButton>
        <IconButton aria-label="Fold" look="plain">
          <svg aria-hidden="true" />
        </IconButton>
      </>
    );

    const stud = screen.getByRole("button", { name: "More" });
    expect(stud).toHaveAttribute("data-variant", "stud");
    expect(stud).toHaveClass("bg-fill-key", "shadow-forged", "active:translate-y-plate-sink");
    expect(screen.getByRole("button", { name: "Fold" })).toHaveAttribute("data-variant", "ghost");
  });
});
