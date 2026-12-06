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

  // William, 6 Dec 2026: "Go with b, forge ember"
  it("is the forge's ember when primary, darker pressed in and a cold plate when disabled", () => {
    render(
      <>
        <Button>Raise banner</Button>
        <Button disabled>Save</Button>
      </>
    );

    const primary = screen.getByRole("button", { name: "Raise banner" });
    expect(primary).toHaveClass("bg-fill-ember", "text-on-ember", "border-ember-deep");
    expect(primary).toHaveClass("hover:bg-fill-ember-hover", "active:bg-fill-ember-press");
    // disabled, it never fades into a dim ember: a cold plate whose letters still read
    const disabled = screen.getByRole("button", { name: "Save" });
    expect(disabled).toHaveClass("disabled:bg-fill-cold", "disabled:text-muted-foreground");
    expect(disabled).toHaveClass("disabled:opacity-100");
    expect(disabled).not.toHaveClass("disabled:opacity-50");
  });

  it("keeps a secondary key iron", () => {
    render(<Button variant="secondary">Store</Button>);

    const button = screen.getByRole("button", { name: "Store" });
    expect(button).toHaveClass("bg-fill-iron");
    expect(button.className).not.toMatch(/ember/);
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
