import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BANNER_ART } from "../banner-art";

import { ShapePicker } from "./ShapePicker";

describe("the shape picker", () => {
  it("offers the evil four last, each drawn with its own bar and top", async () => {
    const onPick = vi.fn();
    render(
      <ShapePicker
        value="swallowtail"
        sigil="skull"
        colour="#8b1a1a"
        sigilColour="#f2e7d2"
        onPick={onPick}
      />
    );
    const shapes = screen.getAllByRole("radio");
    expect(shapes).toHaveLength(14);
    expect(shapes.slice(10).map((shape) => shape.getAttribute("aria-label"))).toEqual([
      "Flayed hide",
      "Bat wing",
      "Maw",
      "Trophy standard",
    ]);
    const maw = screen.getByRole("radio", { name: "Maw" });
    const top = maw.querySelectorAll('[data-fitting="top"] path');
    expect([...top].map((path) => path.getAttribute("d"))).toEqual(
      BANNER_ART.maw.fittings.top.map((part) => part.d)
    );
    await userEvent.click(maw);
    expect(onPick).toHaveBeenCalledWith("maw");
  });
});
