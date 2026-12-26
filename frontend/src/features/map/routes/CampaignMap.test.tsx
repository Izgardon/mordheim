/**
 * The campaign map (William, 30 Nov 2026), on the real routes over the fake API: the districts as
 * markers over the art, one opening to its holder, rules and connected districts (each opening
 * that one), Take it for your warband with the server's warning, Find a district, and Edit map
 * for those with `manage_map` only.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignFor } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { makeDistrict, makeMapPage, makeMapRule } from "@/test/map-fixtures";
import { setupUser } from "@/test/user-event";

import "@/features/campaigns/routes/CampaignLayout";
import "@/features/map/routes/CampaignMap";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

const PAGE = `/campaigns/${CAMPAIGN_ID}/map`;
const MAP = `/campaigns/${CAMPAIGN_ID}/map/`;

// jsdom lays nothing out: the map's frame measures 1000 × 600
const sizes = { clientWidth: 1000, clientHeight: 600 };
const kept = Object.keys(sizes).map(
  (key) => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const
);
beforeAll(() => {
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
});
afterAll(() => {
  for (const [key, descriptor] of kept) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
  }
});

const openAs = (role: "owner" | "player", enable_map = true) => {
  fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor(role, { enable_map }));
  return renderApp(PAGE);
};

beforeEach(() => {
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET ${MAP}`, makeMapPage());
});

afterEach(() => {
  cleanupApps();
});

describe("The campaign map", () => {
  // William, 24 Dec 2026: "can we have that city background on all campaign section pages"
  it("stands under the city's skyline, which burns while a battle is being fought", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/players/`, [{ id: 2, battle_fighting: true }]);
    openAs("player");

    await screen.findByRole("button", { name: "Middle Bridge" });
    await waitFor(() =>
      expect(document.querySelector("[data-skyline]")).toHaveAttribute("data-skyline", "burning")
    );
  });

  it("opens a district to its holder, rules and connected districts, each opening that one", async () => {
    const user = setupUser();
    openAs("player");

    await user.click(await screen.findByRole("button", { name: "Middle Bridge" }));
    const panel = screen.getByRole("complementary", { name: "Middle Bridge" });
    expect(within(panel).getByText("Nobody")).toBeInTheDocument();
    expect(within(panel).getByText("Advantage:")).toBeInTheDocument();
    expect(within(panel).getByText(/installed a toll here/)).toBeInTheDocument();
    const roads = within(panel).getByRole("region", { name: "Connected districts" });
    expect(
      within(roads)
        .getAllByRole("button")
        .map((link) => link.textContent)
    ).toEqual(["Rich Quarter", "The Rock"]);

    await user.click(within(roads).getByRole("button", { name: "The Rock" }));
    const rock = screen.getByRole("complementary", { name: "The Rock" });
    expect(within(rock).getByText("Rats")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "The Rock, held by Rats" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.queryByRole("button", { name: "Edit map" })).toBeNull();
  });

  it("takes a district for your warband and shows the server's warning", async () => {
    const user = setupUser();
    fakeApi.on(`POST ${MAP}districts/3/take/`, () => ({
      district: makeDistrict({
        id: 3,
        name: "The Rock",
        rules: [],
        holder: { id: 7, name: "Monks", player: "Raider", colour: "#2e8555" },
        capabilities: { take: false, give_up: true },
      }),
      warnings: [{ code: "district_taken_from", message: "Rats held The Rock." }],
    }));
    openAs("player");

    await user.click(await screen.findByRole("button", { name: "The Rock, held by Rats" }));
    await user.click(screen.getByRole("button", { name: "Take it" }));

    expect(await screen.findByText("Rats held The Rock.")).toBeInTheDocument();
    expect(fakeApi.bodyOf(`POST ${MAP}districts/3/take/`)).toEqual({ warband_id: 7 });
    expect(screen.getByRole("button", { name: "The Rock, held by Monks" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Give it up" })).toBeInTheDocument();
  });

  it("finds a district by name and opens it", async () => {
    const user = setupUser();
    openAs("player");

    await user.type(await screen.findByRole("combobox", { name: "Find a district" }), "rich");
    await user.keyboard("{Enter}");

    expect(screen.getByRole("complementary", { name: "Rich Quarter" })).toBeInTheDocument();
  });

  it("lets a manager edit a district's rules, and join two districts", async () => {
    const user = setupUser();
    fakeApi.on(`PATCH ${MAP}districts/2/`, (body: object) =>
      makeDistrict({ id: 2, name: "Rich Quarter", ...body })
    );
    fakeApi.on(`POST ${MAP}connections/`, () => ({ id: 12, a: 2, b: 3 }));
    openAs("owner");

    await user.click(await screen.findByRole("button", { name: "Edit map" }));
    await user.click(screen.getByRole("button", { name: "Rich Quarter" }));
    await user.click(screen.getByRole("button", { name: "Add a rule line" }));
    await user.type(screen.getByRole("textbox", { name: "Rule 1 title" }), "Hard Fought");
    await user.type(screen.getByRole("textbox", { name: "Rule 1 text" }), "Hold it to gain it.");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(fakeApi.bodyOf(`PATCH ${MAP}districts/2/`)).toEqual({
      name: "Rich Quarter",
      colour: "",
      rules: [{ title: "Hard Fought", text: "Hold it to gain it." }],
    });

    await user.click(screen.getByRole("button", { name: "Connect" }));
    await user.click(screen.getByRole("button", { name: "Rich Quarter" }));
    await user.click(screen.getByRole("button", { name: "The Rock, held by Rats" }));
    expect(fakeApi.bodyOf(`POST ${MAP}connections/`)).toEqual({ a: 2, b: 3 });
  });

  it("says so when the map is switched off", async () => {
    openAs("player", false);
    expect(
      await screen.findByText("The map is switched off for this campaign.")
    ).toBeInTheDocument();
  });
});

describe("The map's own rules", () => {
  const rules = [
    makeMapRule({
      id: 21,
      title: "Explore the districts",
      body: "Each battle takes place.\n\nNext.",
    }),
    makeMapRule({ id: 22, title: "The Gates of Mordheim", body: "1/2 price to hire Luthor." }),
  ];

  // William, 4 Dec 2026: "opens with the selected one highlighted but it shows them all there"
  it("shows them as pills above the map, each opening every rule at its own", async () => {
    const user = setupUser();
    fakeApi.on(`GET ${MAP}`, makeMapPage({ rules }));
    openAs("player");

    const line = await screen.findByRole("region", { name: "Map rules" });
    expect(
      within(line)
        .getAllByRole("button")
        .map((pill) => pill.textContent)
    ).toEqual(["Explore the districts", "The Gates of Mordheim"]);

    await user.click(within(line).getByRole("button", { name: "The Gates of Mordheim" }));
    const modal = screen.getByRole("dialog", { name: "Map rules" });
    const articles = within(modal).getAllByRole("article");
    expect(articles.map((article) => article.getAttribute("aria-label"))).toEqual([
      "Explore the districts",
      "The Gates of Mordheim",
    ]);
    expect(articles[1]).toHaveAttribute("data-opened");
    expect(articles[0]).not.toHaveAttribute("data-opened");
    expect(within(articles[1]).getByText("1/2 price to hire Luthor.")).toBeInTheDocument();
    expect(within(modal).queryByRole("button", { name: /^Edit/ })).toBeNull();
  });

  it("shows no pills when the map has no rules", async () => {
    openAs("player");

    expect(await screen.findByRole("button", { name: "Middle Bridge" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Map rules" })).toBeNull();
  });

  it("lets a manager add a rule while editing the map, and move one", async () => {
    const user = setupUser();
    fakeApi.on(`GET ${MAP}`, makeMapPage({ rules }));
    fakeApi.on(`POST /campaigns/${CAMPAIGN_ID}/campaign-rules/`, (body: object) =>
      makeMapRule({ id: 23, ...body })
    );
    fakeApi.on(`PUT /campaigns/${CAMPAIGN_ID}/campaign-rules/order/`, () => [rules[1], rules[0]]);
    openAs("owner");

    await user.click(await screen.findByRole("button", { name: "Edit map" }));
    await user.click(screen.getByRole("button", { name: "Add rule" }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), "Fog");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add rule" }));

    expect(fakeApi.bodyOf(`POST /campaigns/${CAMPAIGN_ID}/campaign-rules/`)).toEqual({
      title: "Fog",
      body: "",
      umbrella: "",
      kind: "map",
    });
    const added = await screen.findByRole("article", { name: "Fog" });
    expect(added).toHaveAttribute("data-opened");
    await user.keyboard("{Escape}");

    const line = screen.getByRole("region", { name: "Map rules" });
    await user.click(within(line).getByRole("button", { name: "Explore the districts" }));
    const first = screen.getByRole("article", { name: "Explore the districts" });
    await user.click(within(first).getByRole("button", { name: "Move down" }));
    expect(fakeApi.bodyOf(`PUT /campaigns/${CAMPAIGN_ID}/campaign-rules/order/`)).toEqual({
      ids: [22, 21, 23],
      kind: "map",
    });
  });
});
