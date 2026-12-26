/**
 * The Campaign rules page (William, 7 Nov 2026: "campaign wide rules that are not house rules ...
 * admin only"; 19 Nov 2026: three lists, related rules under umbrellas; 24 Dec 2026: a row opens in
 * place on the web, in its own modal on a phone), on the real routes over the fake API server: every member reads the campaign's rules, its battle
 * rules and its charts; the owner and admins add, edit, move and delete all three.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignFor } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { setupUser } from "@/test/user-event";

import type { CampaignChart, CampaignRule } from "../types/rule-types";

// The campaign's routes load on demand; importing them first lets each lazy() resolve at once.
import "@/features/campaigns/routes/CampaignLayout";
import "@/features/rules/routes/CampaignRules";
import { findView } from "@/test/surface-view";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
const screenIs = vi.hoisted(() => ({ phone: false }));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => screenIs.phone }));

const PAGE = `/campaigns/${CAMPAIGN_ID}/campaign-rules`;
const RULES = `/campaigns/${CAMPAIGN_ID}/campaign-rules/`;
const CHARTS = `/campaigns/${CAMPAIGN_ID}/campaign-charts/`;

const rule = (
  overrides: Partial<CampaignRule> & Pick<CampaignRule, "id" | "title">
): CampaignRule => ({
  campaign_id: CAMPAIGN_ID,
  kind: "campaign",
  body: "",
  umbrella: "",
  order: 0,
  chart: null,
  ...overrides,
});

/** The row a rule or chart is read in: its button's list item. */
const rowOf = (button: HTMLElement) => button.closest("li") as HTMLElement;

const comet = rule({ id: 3, title: "The Comet's Fall", body: "Each night a shard falls." });
const curfew = rule({
  id: 4,
  title: "Curfew",
  body: "No warband leaves after the bell.",
  order: 1,
});
const fog = rule({
  id: 5,
  kind: "battle",
  title: "Fog",
  body: 'Visibility is 12".',
  umbrella: "Weather",
  order: 2,
});
const hail = rule({
  id: 6,
  kind: "battle",
  title: "Hail",
  body: "Missiles are at -1.",
  umbrella: "Weather",
  order: 3,
});
const storm = rule({
  id: 8,
  kind: "battle",
  title: "Northern wind",
  body: "A storm rolls in.",
  order: 4,
  chart: {
    dice: "D6",
    description: "",
    note: "The powder stays wet.",
    rows: [{ id: 5, result: "1-3", name: "Squall", text: "Missiles are at -1." }],
  },
});
const monsters: CampaignChart = {
  id: 9,
  campaign_id: CAMPAIGN_ID,
  title: "Monster encounters",
  description: "Roll when a warrior enters the marsh.",
  dice: "2D6",
  note: "Add 1 at night.",
  umbrella: "",
  battle_roll: "",
  order: 0,
  rows: [
    { id: 1, result: "2", name: "Colossal Squig", text: "It charges the nearest warrior." },
    { id: 2, result: "3-4", name: "Cultists", text: "" },
  ],
};

beforeEach(() => {
  screenIs.phone = false;
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET ${RULES}`, [comet, curfew, fog, hail, storm]);
  fakeApi.on(`GET ${CHARTS}`, [monsters]);
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanupApps();
  vi.restoreAllMocks();
});

describe("The Campaign rules page", () => {
  it("splits the campaign's rules, its battle rules and its charts into three lists", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    renderApp(PAGE);

    for (const title of ["Campaign rules", "Battle rules", "Charts"]) {
      expect(await screen.findByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
    // the battle rules sharing an umbrella are one row, named by it
    expect(await screen.findByRole("button", { name: /^Weather/ })).toHaveTextContent("2 rules");
    expect(screen.queryByRole("button", { name: /^Fog/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Monster encounters/ })).toHaveTextContent(
      "2D6 · 2 results"
    );
  });

  // William, 24 Dec 2026: "on web can campaign rules open as an expand within the table"
  it("opens a rule in its row on the web, an umbrella's rules together, one row at a time", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    const lone = await screen.findByRole("button", { name: /^Curfew/ });
    expect(lone).toHaveAttribute("aria-expanded", "false");
    await user.click(lone);
    expect(within(rowOf(lone)).getByText(curfew.body)).toBeInTheDocument();
    expect(within(rowOf(lone)).queryByRole("button", { name: /^Edit/ })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();

    const weather = screen.getByRole("button", { name: /^Weather/ });
    await user.click(weather);
    expect(within(rowOf(weather)).getByText(fog.body)).toBeInTheDocument();
    expect(within(rowOf(weather)).getByText(hail.body)).toBeInTheDocument();
    expect(screen.queryByText(curfew.body)).toBeNull();

    await user.click(weather);
    expect(weather).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(fog.body)).toBeNull();
  });

  it("opens each in its own modal on a phone, an umbrella's rules together in one", async () => {
    screenIs.phone = true;
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: /^Curfew/ }));
    const one = await screen.findByRole("dialog", { name: "Curfew" });
    expect(within(one).getByText(curfew.body)).toBeInTheDocument();
    expect(within(one).queryByText(comet.body)).toBeNull();
    expect(within(one).queryByRole("button", { name: /^Edit/ })).toBeNull();

    await user.click(within(one).getByRole("button", { name: "Close" }));
    await user.click(await screen.findByRole("button", { name: /^Weather/ }));

    const both = await screen.findByRole("dialog", { name: "Weather" });
    expect(within(both).getByText(fog.body)).toBeInTheDocument();
    expect(within(both).getByText(hail.body)).toBeInTheDocument();
  });

  it("shows a rule's own table in its row, and not in the Charts list", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    const wind = await screen.findByRole("button", { name: /^Northern wind/ });
    await user.click(wind);

    const open = within(rowOf(wind));
    expect(open.getByText("A storm rolls in.")).toBeInTheDocument();
    expect(open.getByRole("cell", { name: "Squall" })).toBeInTheDocument();
    expect(open.getByText("The powder stays wet.")).toBeInTheDocument();
    // the Charts list holds the reference charts only
    expect(screen.queryByRole("button", { name: /^Northern wind.*results/ })).toBeNull();
  });

  it("finds a rule by a result on its own table", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    const search = await screen.findByLabelText(
      "Search the campaign rules, battle rules and charts"
    );
    await user.type(search, "squall");

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Northern wind/ })).toBeInTheDocument()
    );
    expect(screen.queryByRole("button", { name: /^Weather/ })).toBeNull();
  });

  it("shows a chart's results, its dice and its note in its row", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    const chart = await screen.findByRole("button", { name: /^Monster encounters/ });
    await user.click(chart);

    const open = within(rowOf(chart));
    expect(open.getByText(monsters.description)).toBeInTheDocument();
    expect(open.getByRole("columnheader", { name: "2D6" })).toBeInTheDocument();
    expect(open.getByRole("cell", { name: "Colossal Squig" })).toBeInTheDocument();
    expect(open.getByText("Add 1 at night.")).toBeInTheDocument();
  });

  it("finds a chart by one of its results, and a battle rule by its umbrella", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    const user = setupUser();
    renderApp(PAGE);

    const search = await screen.findByLabelText(
      "Search the campaign rules, battle rules and charts"
    );
    await user.type(search, "squig");

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Monster encounters/ })).toBeInTheDocument()
    );
    expect(screen.queryByRole("button", { name: /^Curfew/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Weather/ })).toBeNull();
  });

  it("lets an admin add a battle rule under an umbrella, which opens that umbrella", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("admin"));
    fakeApi.on(`POST ${RULES}`, (body: Partial<CampaignRule>) =>
      rule({ id: 7, title: body.title ?? "", ...body, order: 4 })
    );
    const user = setupUser();
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add battle rule" }));
    const form = screen.getByRole("form", { name: "Add a battle rule" });
    await user.type(within(form).getByLabelText("Title"), " Blizzard ");
    await user.type(within(form).getByLabelText("Umbrella"), "Weather");
    await user.type(within(form).getByLabelText("Rule"), "Nobody may run.");
    await user.click(within(form).getByRole("button", { name: "Add rule" }));

    expect(fakeApi.bodyOf(`POST ${RULES}`)).toEqual({
      title: "Blizzard",
      body: "Nobody may run.",
      umbrella: "Weather",
      kind: "battle",
    });
    const row = rowOf(await screen.findByRole("button", { name: /^Weather/, expanded: true }));
    expect(within(row).getByText("Nobody may run.")).toBeInTheDocument();
  });

  it("lets an admin edit a rule and move it from its open row", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("admin"));
    fakeApi.on(`PUT ${RULES}order/`, () => [
      { ...curfew, order: 0 },
      { ...comet, order: 1 },
      fog,
      hail,
      storm,
    ]);
    fakeApi.on(`PATCH ${RULES}4/`, (body: Partial<CampaignRule>) => ({ ...curfew, ...body }));
    const user = setupUser();
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: /^Curfew/ }));
    const open = () =>
      within(rowOf(screen.getByRole("button", { name: /^Curfew/, expanded: true })));
    await user.click(open().getByRole("button", { name: "Move up" }));

    await waitFor(() =>
      expect(fakeApi.bodyOf(`PUT ${RULES}order/`)).toEqual({ ids: [4, 3, 5, 6, 8] })
    );

    // the moves' quiet key, not an iron one (William, 7 Dec 2026)
    const edit = open().getByRole("button", { name: "Edit Curfew" });
    expect(edit.className).toBe(open().getByRole("button", { name: "Move up" }).className);
    await user.click(edit);
    const dialog = await findView("Edit the rule");
    await user.clear(within(dialog).getByLabelText("Title"));
    await user.type(within(dialog).getByLabelText("Title"), "Curfew Bell");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    // the row stays open under its new title
    expect(
      await screen.findByRole("button", { name: /^Curfew Bell/, expanded: true })
    ).toBeInTheDocument();
    expect(fakeApi.bodyOf(`PATCH ${RULES}4/`)).toEqual({
      title: "Curfew Bell",
      body: curfew.body,
      umbrella: "",
      chart: null, // it has none, and saying so leaves the rule without one
    });
  });

  it("lets an admin add a chart with its results", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("admin"));
    fakeApi.on(`POST ${CHARTS}`, (body: Partial<CampaignChart>) => ({
      ...monsters,
      id: 11,
      ...body,
    }));
    const user = setupUser();
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add chart" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a chart" });
    await user.type(within(dialog).getByLabelText("Title"), "Spring weather");
    await user.type(within(dialog).getByLabelText("Result 1 roll"), "1-2");
    await user.type(within(dialog).getByLabelText("Result 1 name"), "Clear");
    // the battle screen offers it once, as the game starts (William, 2 Dec 2026)
    await user.selectOptions(
      within(dialog).getByLabelText("Rolled in battle"),
      "At the start of the game"
    );
    await user.click(within(dialog).getByRole("button", { name: "Add chart" }));

    await waitFor(() =>
      expect(fakeApi.bodyOf(`POST ${CHARTS}`)).toEqual({
        title: "Spring weather",
        description: "",
        dice: "D6",
        note: "",
        umbrella: "",
        battle_roll: "game_start",
        rows: [{ result: "1-2", name: "Clear", text: "" }],
      })
    );
  });

  it("is named for the published campaign it plays", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, { ...campaignFor("player"), preset_id: 3 });
    fakeApi.on("GET /campaign-presets/", [{ id: 3, slug: "khemri", name: "Khemri" }]);
    renderApp(PAGE);

    expect(await screen.findByRole("heading", { level: 1, name: "Khemri" })).toBeInTheDocument();
  });

  it("is under the Rules eyebrow and says when a list is empty", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    fakeApi.on(`GET ${RULES}`, []);
    fakeApi.on(`GET ${CHARTS}`, []);
    renderApp(PAGE);

    // named for the published campaign it plays, Mordheim when none (William, 22 Nov 2026)
    const heading = await screen.findByRole("heading", { level: 1, name: "Mordheim" });
    expect(heading.previousElementSibling).toHaveTextContent(/^Rules$/);
    expect(await screen.findByText("No campaign rules yet.")).toBeInTheDocument();
    expect(screen.getByText("No battle rules yet.")).toBeInTheDocument();
    expect(screen.getByText("No charts yet.")).toBeInTheDocument();
  });

  it("drops a list's empty line while its first rule is being written", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("admin"));
    fakeApi.on(`GET ${RULES}`, []);
    fakeApi.on(`GET ${CHARTS}`, []);
    const user = setupUser();
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add campaign rule" }));

    expect(screen.getByRole("form", { name: "Add a campaign rule" })).toBeInTheDocument();
    expect(screen.queryByText("No campaign rules yet.")).toBeNull();
    expect(screen.getByText("No battle rules yet.")).toBeInTheDocument();
  });
});
