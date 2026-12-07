import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Banner } from "./Banner";
import { BANNER_ART } from "./banner-art";
import { sigilArt } from "./heraldry";
import { Sigil } from "./Sigil";

const cloth = (container: HTMLElement, d: string) => container.querySelector(`path[d="${d}"]`);

describe("the banner", () => {
  it("hangs its shape from a gilt rod in the field colour, its sigil in its own", () => {
    const { container } = render(
      <Banner
        shape="gonfalon"
        sigil="eagle"
        colour="#1f3a93"
        sigilColour="#d4a73c"
        label="Gonfalon banner"
      />
    );
    expect(screen.getByRole("img", { name: "Gonfalon banner" })).toHaveAttribute(
      "data-banner",
      "gonfalon"
    );
    expect(cloth(container, BANNER_ART.gonfalon.cloth)).toHaveStyle({ fill: "#1f3a93" });
    expect(cloth(container, BANNER_ART.gonfalon.trim)).not.toBeNull();
    expect(container.querySelector("svg > rect")).not.toBeNull(); // the rod
    const mark = container.querySelector('g[data-sigil="eagle"]');
    expect(mark).toHaveStyle({ color: "#d4a73c" });
    expect(mark?.querySelector("path")).toHaveAttribute("d", sigilArt("eagle").d);
  });

  it("puts a war banner's pole behind it and cuts the tattered one's holes", () => {
    const war = render(<Banner shape="war_banner" sigil={null} colour="red" />);
    expect(cloth(war.container, BANNER_ART.war_banner.pole)).not.toBeNull();
    expect(war.container.querySelector("g[data-sigil]")).toBeNull(); // a plain field
    const torn = render(<Banner shape="tattered" sigil="skull" colour="red" />);
    expect(cloth(torn.container, BANNER_ART.tattered.cloth)).toHaveAttribute(
      "fill-rule",
      "evenodd"
    );
  });

  it("draws a sigil alone in the text's colour, its details cut out of one path", () => {
    render(<Sigil sigil="spider" label="Spider" />);
    const svg = screen.getByRole("img", { name: "Spider" });
    expect(svg).toHaveAttribute("fill", "currentColor");
    expect(svg.querySelectorAll("path")).toHaveLength(1);
    expect(svg.querySelector("path")).toHaveAttribute("fill-rule", "evenodd");
  });
});
