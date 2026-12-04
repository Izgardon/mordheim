import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { METALS, RIBBONS, VERDIGRIS } from "../medal-art";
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
  });

  it("is drawn in shapes and gradients alone, with only bronze touched by verdigris", () => {
    const draw = (tier: "bronze" | "gold") =>
      render(<Medal tier={tier} theme="kills" icon="GiGiant" seed="giant_slayer:hero:1" />)
        .container;
    const bronze = draw("bronze");
    expect(bronze.querySelector("filter, [filter]")).toBeNull();
    expect(bronze.querySelector(`stop[stop-color="${VERDIGRIS}"]`)).not.toBeNull();
    expect(draw("gold").querySelector(`stop[stop-color="${VERDIGRIS}"]`)).toBeNull();
  });

  it("hangs lower on a long ribbon", () => {
    const { container } = render(
      <Medal tier="gold" theme="coin" icon="GiTargeted" seed="gilded:hero:1" ribbon="long" />
    );
    expect(container.querySelector("svg")!.getAttribute("viewBox")).toBe("0 0 100 168");
  });

  it("wears the same way each time it is drawn", () => {
    const draw = () =>
      render(
        <Medal tier="silver" theme="coin" icon="GiTargeted" seed="wanted:hero:4" />
      ).container.innerHTML.replace(/id="[^"]*"|url\(#[^)]*\)/g, "");
    expect(draw()).toEqual(draw());
  });
});
