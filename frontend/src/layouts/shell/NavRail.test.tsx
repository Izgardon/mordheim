import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CAMPAIGN_ID, campaignSummary } from "@/test/campaign-fixtures";

import NavRail from "./NavRail";

const BASE = `/campaigns/${CAMPAIGN_ID}`;

/** Where the rail's links and its search field take the app. */
function Where({ seen }: { seen: { pathname: string; search: string } }) {
  const location = useLocation();
  seen.pathname = location.pathname;
  seen.search = location.search;
  return null;
}

const renderRail = (path: string, campaign = campaignSummary()) => {
  const seen = { pathname: path, search: "" };
  render(
    <MemoryRouter initialEntries={[path]}>
      <NavRail campaign={campaign} userName="Raider" tools={null} />
      <Where seen={seen} />
    </MemoryRouter>
  );
  return { location: () => ({ ...seen }) };
};

const links = (group: HTMLElement) =>
  within(group)
    .getAllByRole("link")
    .map((link) => link.textContent);

describe("the rail's References and Rules", () => {
  it("are two sections, the search field heading References and the rulebook with the house rules and the campaign rules under Rules", () => {
    renderRail(`${BASE}/house-rules`);

    const references = screen.getByRole("group", { name: "References" });
    const rules = screen.getByRole("group", { name: "Rules" });

    expect(within(references).getByRole("heading", { name: "References" })).toBeInTheDocument();
    expect(links(references)).toEqual([
      "Wargear",
      "Skills",
      "Spells",
      "Specials",
      "Bestiary",
      "Hired swords",
      "Dramatis personae",
      "Warband lists",
    ]);
    expect(within(rules).getByRole("heading", { name: "Rules" })).toBeInTheDocument();
    expect(links(rules)).toEqual(["Rules", "House rules", "Campaign rules"]);
    expect(within(rules).getByRole("link", { name: "Rules" })).toHaveAttribute(
      "href",
      `${BASE}/rules`
    );
    expect(within(rules).getByRole("link", { name: "House rules" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("holds no search field: Search everything sits in the web's top bar (William, 6 Dec 2026)", () => {
    renderRail(`${BASE}/house-rules`);

    expect(screen.queryByRole("search")).not.toBeInTheDocument();
  });
});

// on a short window House rules sat under the fold, and nothing on the rail read as current
describe("the rail's current page", () => {
  afterEach(() => vi.restoreAllMocks());

  const scrolledTo = (rowTop: number) => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element
    ) {
      return this.matches("[aria-current]")
        ? new DOMRect(0, rowTop, 200, 36)
        : new DOMRect(0, 0, 232, 900);
    });
    renderRail(`${BASE}/house-rules`);
    return screen.getByRole("navigation", { name: "Campaign" }).parentElement?.scrollTop;
  };

  it("is brought into sight from under the fold", () => {
    expect(scrolledTo(964)).toBe(124);
  });

  it("leaves the rail alone when it is already in sight", () => {
    expect(scrolledTo(400)).toBe(0);
  });
});

describe("the rail's Campaign section", () => {
  // William, 29 Nov 2026: "lets just keep the all battles page, ... remove it from web nav"
  it("leads to the overview and the campaign's scenarios, and no longer the battles", () => {
    renderRail(`${BASE}/scenarios`);

    const campaign = screen.getByRole("group", { name: "Campaign" });
    expect(links(campaign)).toEqual(["Campaign", "Scenarios"]);
    expect(links(screen.getByRole("group", { name: "My warband" }))).toEqual(["Warband"]);
    expect(screen.queryByRole("link", { name: "Battles" })).toBeNull();
    expect(within(campaign).getByRole("link", { name: "Scenarios" })).toHaveAttribute(
      "aria-current",
      "page"
    );
  });
});

// William, 2 Dec 2026: "encampments and map should be a campaign page not warband page link"
describe("the rail's encampments and campaign map", () => {
  it("are campaign pages, after the scenarios, with My warband keeping the warband and Trade locations", () => {
    renderRail(
      `${BASE}/map`,
      campaignSummary({ enable_encampments: true, enable_map: true, enable_locations: true })
    );

    const campaign = screen.getByRole("group", { name: "Campaign" });
    expect(links(campaign)).toEqual(["Campaign", "Scenarios", "Encampments", "Campaign map"]);
    expect(within(campaign).getByRole("link", { name: "Campaign map" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(links(screen.getByRole("group", { name: "My warband" }))).toEqual([
      "Warband",
      "Trade locations",
    ]);
  });
});
