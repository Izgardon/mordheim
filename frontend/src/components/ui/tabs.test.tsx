import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { pretendAnimating } from "@/test/animating";

import { Tab, TabList, tabOverflow } from "./tabs";

afterEach(() => vi.restoreAllMocks());

describe("Tabs", () => {
  // Forge (William, 6 Dec 2026): the ember marks the one selected thing
  it("marks the chosen tab, and only it, with its ember", () => {
    render(
      <TabList aria-label="Warband">
        <Tab selected>Roster</Tab>
        <Tab selected={false}>Log</Tab>
      </TabList>
    );

    const roster = screen.getByRole("tab", { name: "Roster" });
    const log = screen.getByRole("tab", { name: "Log" });
    expect(screen.getByRole("tablist", { name: "Warband" })).toContainElement(roster);
    expect(roster).toHaveAttribute("aria-selected", "true");
    expect(roster.querySelector("[data-gem]")).not.toBeNull();
    expect(log).toHaveAttribute("aria-selected", "false");
    expect(log.querySelector("[data-gem]")).toBeNull();
  });

  // William, 6 Dec 2026: "Tab sections aren't clear that they keep scrolling"
  it("says which way more tabs lie past the row's edge", () => {
    expect(tabOverflow({ scrollLeft: 0, clientWidth: 360, scrollWidth: 520 })).toEqual({
      before: false,
      after: true,
    });
    expect(tabOverflow({ scrollLeft: 160, clientWidth: 360, scrollWidth: 520 })).toEqual({
      before: true,
      after: false,
    });
    expect(tabOverflow({ scrollLeft: 0, clientWidth: 360, scrollWidth: 360 })).toEqual({
      before: false,
      after: false,
    });
  });

  it("shows More tabs at the edge of a row wider than its place, and none for a row that fits", () => {
    const widths = (scrollWidth: number) => {
      Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
        configurable: true,
        value: scrollWidth,
      });
      Object.defineProperty(HTMLElement.prototype, "clientWidth", {
        configurable: true,
        value: 360,
      });
    };
    try {
      widths(520);
      const { unmount } = render(
        <TabList aria-label="Warband">
          <Tab selected>Roster</Tab>
        </TabList>
      );
      expect(screen.getByRole("button", { name: "More tabs" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Earlier tabs" })).toBeNull();
      unmount();

      widths(360);
      render(
        <TabList aria-label="Warband">
          <Tab selected>Roster</Tab>
        </TabList>
      );
      expect(screen.queryByRole("button", { name: "More tabs" })).toBeNull();
    } finally {
      delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth;
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
    }
  });

  // the iron plate (William, 9 Dec 2026: "Lets go with B"): the ember travels to the tab picked
  it("sends the ember from the tab left to the one picked", () => {
    pretendAnimating("plate-travel");
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element
    ) {
      const left = this.textContent === "Log" ? 140 : 20;
      return {
        left,
        x: left,
        top: 0,
        y: 0,
        width: 100,
        height: 40,
        right: left + 100,
        bottom: 40,
      } as DOMRect;
    });
    const Row = ({ on }: { on: "Roster" | "Log" }) => (
      <TabList aria-label="Warband">
        <Tab selected={on === "Roster"}>Roster</Tab>
        <Tab selected={on === "Log"}>Log</Tab>
      </TabList>
    );
    const { rerender } = render(<Row on="Roster" />);
    expect(document.querySelector("[data-plate-travel]")).toBeNull();

    rerender(<Row on="Log" />);
    const gem = screen.getByRole("tab", { name: "Log" }).querySelector<SVGElement>("[data-gem]")!;
    expect(gem).toHaveAttribute("data-plate-travel");
    expect(gem.style.getPropertyValue("--plate-travel-from")).toBe("-120px");
  });
});
