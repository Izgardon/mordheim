import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Banner } from "./Banner";
import { BANNER_ART, STREAMERS } from "./banner-art";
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
        variant="hanging"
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
    expect(mark?.querySelectorAll("path")).toHaveLength(sigilArt("eagle").paths.length);
  });

  it("puts a war banner's pole behind it and cuts the tattered one's holes", () => {
    const war = render(<Banner shape="war_banner" sigil={null} colour="red" variant="hanging" />);
    expect(cloth(war.container, BANNER_ART.war_banner.pole)).not.toBeNull();
    expect(war.container.querySelector("g[data-sigil]")).toBeNull(); // a plain field
    const torn = render(<Banner shape="tattered" sigil="skull" colour="red" variant="hanging" />);
    expect(cloth(torn.container, BANNER_ART.tattered.cloth)).toHaveAttribute(
      "fill-rule",
      "evenodd"
    );
  });

  it("flies its shape's streamer on a phone, with no rod", () => {
    const { container } = render(
      <Banner shape="gonfalon" sigil="flame" colour="var(--color-accent)" variant="streamer" />
    );
    expect(cloth(container, STREAMERS.forked.cloth)).toHaveStyle({ fill: "var(--color-accent)" });
    expect(container.querySelector("svg > rect")).toBeNull();
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("draws a sigil alone in the text's colour, its lines as strokes", () => {
    render(<Sigil sigil="spider" label="Spider" />);
    const svg = screen.getByRole("img", { name: "Spider" });
    expect(svg).toHaveAttribute("fill", "currentColor");
    expect(svg.querySelector("path[stroke]")).toHaveAttribute("stroke", "currentColor");
  });
});
