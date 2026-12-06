import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("is a primary button of type button by default, and names its variant", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-variant", "primary");
  });

  // William, 6 Dec 2026, from his phone: "font size still seems too high on most buttons and tabs"
  it("is a 44 px tap target on a phone, its carved capitals at 12 px and closer set", () => {
    render(<Button variant="secondary">Store</Button>);

    const button = screen.getByRole("button", { name: "Store" });
    expect(button).toHaveClass("max-[960px]:h-11", "max-[960px]:text-[12px]");
    expect(button).toHaveClass("max-[960px]:tracking-[0.06em]");
    // the web keeps its own
    expect(button).toHaveClass("h-10", "tracking-[0.1em]", "text-sm");
  });
});
