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

  // William, 6 Dec 2026: "Go with b, forge ember"; 7 Dec 2026: "go with A and 1", the forged plate
  it("is the forge's ember when primary, bevelled, pressed 2 px in and a cold plate when disabled", () => {
    render(
      <>
        <Button>Raise banner</Button>
        <Button disabled>Save</Button>
      </>
    );

    const primary = screen.getByRole("button", { name: "Raise banner" });
    expect(primary).toHaveClass("bg-fill-ember", "text-on-ember", "shadow-ember-key");
    expect(primary).toHaveClass("[border-color:var(--ember-rim)]");
    expect(primary).toHaveClass("hover:bg-fill-ember-hover", "active:bg-fill-ember-press");
    expect(primary).toHaveClass(
      "active:translate-y-plate-sink",
      "active:[border-color:var(--ember-rim-press)]"
    );
    // disabled, it never fades into a dim ember: a cold plate whose letters still read
    const disabled = screen.getByRole("button", { name: "Save" });
    expect(disabled).toHaveClass("disabled:bg-fill-cold", "disabled:text-muted-foreground");
    expect(disabled).toHaveClass("disabled:opacity-100", "disabled:translate-y-0");
    expect(disabled).not.toHaveClass("disabled:opacity-50");
  });

  it("keeps a secondary key forged iron, hammered, bevelled and pressed in", () => {
    render(<Button variant="secondary">Store</Button>);

    const button = screen.getByRole("button", { name: "Store" });
    expect(button).toHaveClass("bg-fill-key", "shadow-forged", "[border-color:var(--key-rim)]");
    expect(button).toHaveClass("active:translate-y-plate-sink", "active:shadow-forged-press");
    expect(button.className).not.toMatch(/ember/);
  });

  it("puts a danger key in old blood and an empty slot in a dashed outline", () => {
    render(
      <>
        <Button variant="danger">Dismiss</Button>
        <Button variant="dashed">Add rule</Button>
      </>
    );

    expect(screen.getByRole("button", { name: "Dismiss" })).toHaveClass(
      "bg-fill-danger-key",
      "text-danger",
      "[border-color:var(--danger-rim)]"
    );
    const slot = screen.getByRole("button", { name: "Add rule" });
    expect(slot).toHaveClass("border-dashed", "text-accent-text");
    expect(slot.className).not.toMatch(/uppercase|fill-key/);
  });

  // William, 6 Dec 2026, from his phone: "font size still seems too high on most buttons and tabs"
  it("is a 44 px tap target on a phone, its carved capitals bold at 12 px and closer set", () => {
    render(<Button variant="secondary">Store</Button>);

    const button = screen.getByRole("button", { name: "Store" });
    expect(button).toHaveClass("max-[960px]:h-11", "max-[960px]:text-[12px]");
    expect(button).toHaveClass("max-[960px]:tracking-[0.045em]");
    // the web keeps its own size, at 700 and closer set than before
    expect(button).toHaveClass("h-10", "font-bold", "tracking-[0.07em]", "text-sm");
  });
});
