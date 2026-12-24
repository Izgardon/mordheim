/**
 * The warband's health check (William, 2 Dec 2026, feature idea 9): the server's warnings in one
 * card, each leading where it is fixed, folded until it is opened.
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

const card = () => screen.getByRole("button", { name: /Needs attention/ });

describe("the warband's health check", () => {
  const scrolled = vi.fn();
  beforeEach(() => {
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

  // William, 24 Dec 2026: "lets just make the 8 issues minimised on entry"
  it("says how many there are, folded, and lists the server's lines once opened", async () => {
    const user = setupUser();
    show();

    expect(card()).toHaveTextContent("4 things to look at");
    expect(card()).toHaveAttribute("aria-expanded", "false");
    for (const line of LINES) expect(screen.queryByText(line.message)).toBeNull();

    await user.click(card());
    expect(card()).toHaveAttribute("aria-expanded", "true");
    for (const line of LINES) expect(screen.getByText(line.message)).toBeInTheDocument();
  });

  it("is folded again on the next visit, however it was left", async () => {
    const user = setupUser();
    const first = show();
    await user.click(card());
    first.unmount();

    show();
    expect(card()).toHaveAttribute("aria-expanded", "false");
  });

  it("shows nothing with nothing to say", () => {
    show({ lines: [] });

    expect(screen.queryByRole("region", { name: "Needs attention" })).toBeNull();
  });

  it("opens a unit's card, in its Edit form where the fix is, and scrolls to it", async () => {
    const user = setupUser();
    show();
    await user.click(card());

    await user.click(screen.getByRole("button", { name: "Magnus: 1 spell to choose." }));
    expect(screen.getByTestId("where")).toHaveTextContent("/campaigns/7/warband?unit=hero-12");
    expect(scrolled).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Bruno is above/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("?unit=hero-13&edit=1");
  });

  it("scrolls to a roster section, and leads to the most warriors setting", async () => {
    const user = setupUser();
    show();
    await user.click(card());

    await user.click(screen.getByRole("button", { name: /7 heroes/ }));
    expect(scrolled).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("link", { name: /warband size is 15/ }));
    expect(screen.getByTestId("where")).toHaveTextContent("/campaigns/7/settings?section=warband");
  });

  it("opens a workshop warband's own Settings for its most warriors", async () => {
    const onSettings = vi.fn();
    const user = setupUser();
    show({ settingsPath: undefined, onSettings });
    await user.click(card());

    await user.click(screen.getByRole("button", { name: /warband size is 15/ }));
    expect(onSettings).toHaveBeenCalledTimes(1);
  });
});
