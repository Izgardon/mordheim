import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Banner } from "./Banner";
import { BANNER_ART } from "./banner-art";
import { GILT_FITTINGS } from "./banner-fittings";
import { EVIL_BANNER_ART } from "./evil-banner-art";
import { BANNER_SHAPES } from "./heraldry";
import { Sigil } from "./Sigil";

const cloth = (container: HTMLElement, d: string) => container.querySelector(`path[d="${d}"]`);
const fittingPaths = (container: HTMLElement, part: string) =>
  [...container.querySelectorAll(`[data-fitting="${part}"] path`)].map((path) =>
    path.getAttribute("d")
  );
const EVIL: string[] = ["flayed_hide", "bat_wing", "maw", "trophy"];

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
    expect(cloth(container, GILT_FITTINGS.bar[0].d)).toHaveAttribute("data-metal", "gilt"); // the rod
    // The sigil is its Game Icon, nested on the cloth's heart in its own colour.
    const mark = container.querySelector('svg > svg[data-sigil="eagle"]');
    expect(mark).toHaveStyle({ color: "#d4a73c" });
    expect(mark).toHaveAttribute("viewBox", "0 0 512 512");
    expect(mark).toHaveAttribute("fill", "currentColor");
    expect(mark).toHaveAttribute("x", "30");
    expect(mark).toHaveAttribute("width", "60");
  });

  it("puts a war banner's pole behind it and cuts the tattered one's holes", () => {
    const war = render(<Banner shape="war_banner" sigil={null} colour="red" />);
    expect(cloth(war.container, BANNER_ART.war_banner.pole)).not.toBeNull();
    expect(war.container.querySelector("[data-sigil]")).toBeNull(); // a plain field
    const torn = render(<Banner shape="tattered" sigil="skull" colour="red" />);
    expect(cloth(torn.container, BANNER_ART.tattered.cloth)).toHaveAttribute(
      "fill-rule",
      "evenodd"
    );
  });

  it("hangs the classic ten from the gilt rod and its finials", () => {
    const classic = BANNER_SHAPES.filter(({ key }) => !EVIL.includes(key));
    expect(classic).toHaveLength(10);
    for (const { key } of classic) {
      const { container, unmount } = render(<Banner shape={key} sigil="rat" colour="red" />);
      expect(fittingPaths(container, "bar")).toEqual([GILT_FITTINGS.bar[0].d]);
      expect(fittingPaths(container, "top")).toEqual([GILT_FITTINGS.top[0].d]);
      expect(container.querySelector('[data-fitting="hung"]')).toBeNull();
      expect(container.querySelector("[data-sigil]")).toHaveAttribute("y", "40");
      unmount();
    }
  });

  it("hangs each evil shape from its own bar and top, set with chaos stars or a skull", () => {
    const evil = BANNER_SHAPES.filter(({ key }) => EVIL.includes(key));
    expect(evil.map(({ name }) => name)).toEqual([
      "Flayed hide",
      "Bat wing",
      "Maw",
      "Trophy standard",
    ]);
    const tops = new Set<string>();
    for (const { key } of evil) {
      const art = EVIL_BANNER_ART[key as keyof typeof EVIL_BANNER_ART];
      const { container, unmount } = render(<Banner shape={key} sigil="rat" colour="red" />);
      const bar = fittingPaths(container, "bar");
      const top = fittingPaths(container, "top");
      expect(bar).toEqual(art.fittings.bar.map((part) => part.d));
      expect(top).toEqual(art.fittings.top.map((part) => part.d));
      expect(bar).not.toContain(GILT_FITTINGS.bar[0].d);
      expect(top).not.toContain(GILT_FITTINGS.top[0].d);
      // Its bar is iron or bone, never the classic gilt.
      const metals = [...container.querySelectorAll('[data-fitting="bar"] path')].map((path) =>
        path.getAttribute("data-metal")
      );
      expect(metals.every((metal) => metal === "iron" || metal === "bone")).toBe(true);
      expect(container.querySelector("[data-sigil]")).toHaveAttribute("y", String(art.sigil.y));
      tops.add(top.join(""));
      unmount();
    }
    expect(tops.size).toBe(4); // each its own top
    // The trophy standard hangs chains and skulls and takes an arrow; its holes are cut.
    const trophy = render(<Banner shape="trophy" sigil={null} colour="red" />);
    expect(fittingPaths(trophy.container, "hung")).toHaveLength(4);
    expect(cloth(trophy.container, BANNER_ART.trophy.cloth)).toHaveAttribute(
      "fill-rule",
      "evenodd"
    );
  });

  it("draws a sigil alone in the text's colour, through Game Icons", () => {
    render(<Sigil sigil="spider" label="Spider" />);
    const svg = screen.getByRole("img", { name: "Spider" });
    expect(svg).toHaveAttribute("fill", "currentColor");
    expect(svg).toHaveAttribute("viewBox", "0 0 512 512");
    expect(svg).toHaveAttribute("data-sigil", "spider");
    expect(svg.querySelector("path")).not.toBeNull();
  });

  it("leaves a sigil out of the reading order unless it is labelled", () => {
    const { container } = render(<Sigil sigil="kraken" className="h-7 w-7" />);
    const svg = container.querySelector('svg[data-sigil="kraken"]');
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("h-7", "w-7");
    expect(screen.queryByRole("img")).toBeNull();
  });
});
