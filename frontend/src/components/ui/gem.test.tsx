import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Gem } from "./gem";

describe("Gem", () => {
  // William, 6 Dec 2026: "let's drop the green too for it": the selection mark is an ember
  it("is an ember in the theme's ember tokens, with no green", () => {
    const { container } = render(<Gem />);

    const stops = [...container.querySelectorAll("stop")].map((stop) => stop.style.stopColor);
    expect(stops).toEqual(["var(--ember-hi)", "var(--ember)", "var(--ember-deep)"]);
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{6}/i);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
