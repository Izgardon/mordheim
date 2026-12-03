import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { METALS, RIBBONS } from "../medal-art";
import Medal from "./Medal";

describe("Medal", () => {
  it("hangs a ribbon of what it is for and strikes the tier's metal", () => {
    const { container } = render(
      <Medal tier="gold" theme="magic" icon="GiFireball" seed="battlemage:hero:1" />
    );
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelector(`path[fill="${RIBBONS.magic.cloth}"]`)).not.toBeNull();
    expect(svg.querySelector(`stop[stop-color="${METALS.gold.hi}"]`)).not.toBeNull();
    expect(container.textContent).not.toContain("×");
  });

  it("says how many times it was earned", () => {
    const { container } = render(
      <Medal tier="bronze" theme="kills" icon="GiGiant" seed="giant_slayer:hero:1" count={3} />
    );
    expect(container.textContent).toContain("×3");
    expect(container.querySelector('[filter="url(#medal-verdigris)"]')).not.toBeNull();
  });

  it("wears the same way each time it is drawn", () => {
    const draw = () =>
      render(
        <Medal tier="silver" theme="coin" icon="GiTargeted" seed="wanted:hero:4" />
      ).container.innerHTML.replace(/id="[^"]*"|url\(#[^)]*a\)|url\(#[^)]*b\)/g, "");
    expect(draw()).toEqual(draw());
  });
});
