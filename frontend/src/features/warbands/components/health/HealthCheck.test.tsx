/**
 * The warband's health check (William, 2 Dec 2026, feature idea 9): the server's warnings in one
 * card, each leading where it is fixed, folded or not as this browser remembers per warband.
 */
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import type { HealthLine } from "../../types/warband-sheet";
import HealthCheck from "./HealthCheck";

const LINES: HealthLine[] = [
  {
    code: "hero_cap",
    message: "The warband has 7 heroes; the most it may have is 6.",
    target: { section: "heroes" },
  },
  {
    code: "warband_over_size",
    message: "The warband has 16 models; its warband size is 15.",
    target: { setting: "max_units" },
  },
  { code: "picks_to_choose", message: "Magnus: 1 spell to choose.", target: { unit: "hero-12" } },
  {
    code: "above_race_max",
    message: "Bruno is above his race's maximum: Strength 5 (max 4).",
    target: { unit: "hero-13", edit: true },
  },
];

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

const show = (props: Partial<Parameters<typeof HealthCheck>[0]> = {}) =>
  render(
    <MemoryRouter initialEntries={["/campaigns/7/warband"]}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <HealthCheck
                warbandId={9}
                lines={LINES}
                settingsPath="/campaigns/7/settings?section=warband"
                {...props}
              />
              <section id="roster-heroes" />
              <article id="unit-hero-12" />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe("the warband's health check", () => {
  const scrolled = vi.fn();
  beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollIntoView = scrolled;
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
      run(0);
      return 0;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    scrolled.mockReset();
  });

  it("lists the server's lines and how many", () => {
    show();

    expect(screen.getByRole("button", { name: /Needs attention/ })).toHaveTextContent(
      "4 things to look at"
    );
    for (const line of LINES) expect(screen.getByText(line.message)).toBeInTheDocument();
  });

  it("shows nothing with nothing to say", () => {
    show({ lines: [] });

    expect(screen.queryByRole("region", { name: "Needs attention" })).toBeNull();
  });

  it("opens a unit's card, in its Edit form where the fix is, and scrolls to it", async () => {
    const user = setupUser();
    show();

    await user.click(screen.getByRole("button", { name: "Magnus: 1 spell to choose." }));
    expect(screen.getByTestId("where")).toHaveTextContent("/campaigns/7/warband?unit=hero-12");
    expect(scrolled).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Bruno is above/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("?unit=hero-13&edit=1");
  });

  it("scrolls to a roster section, and leads to the most warriors setting", async () => {
    const user = setupUser();
    show();

    await user.click(screen.getByRole("button", { name: /7 heroes/ }));
    expect(scrolled).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("link", { name: /warband size is 15/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/campaigns/7/settings?section=warband");
  });

  it("opens a workshop warband's own Settings for its most warriors", async () => {
    const onSettings = vi.fn();
    const user = setupUser();
    show({ settingsPath: undefined, onSettings });

    await user.click(screen.getByRole("button", { name: /warband size is 15/ }));
    expect(onSettings).toHaveBeenCalledTimes(1);
  });

  it("remembers it folded for this warband", async () => {
    const user = setupUser();
    const first = show();

    await user.click(screen.getByRole("button", { name: /Needs attention/ }));
    expect(screen.queryByText("Magnus: 1 spell to choose.")).toBeNull();
    first.unmount();

    show();
    expect(screen.getByRole("button", { name: /Needs attention/ })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    show({ warbandId: 10 });
    expect(screen.getAllByRole("button", { name: /Needs attention/ })[1]).toHaveAttribute(
      "aria-expanded",
      "true"
    );
  });

  it("still works where the browser keeps nothing", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const user = setupUser();
    show();

    await user.click(screen.getByRole("button", { name: /Needs attention/ }));
    expect(screen.queryByText("Magnus: 1 spell to choose.")).toBeNull();
    vi.restoreAllMocks();
  });
});
