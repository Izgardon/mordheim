/**
 * My workshop's pages (apps/workshop): a list in Home's frame with its code and Edit list and no
 * campaign shell, on its own with the way back to the workshop (William, 7 Dec 2026: "it should be
 * fully focused on that one"), its Reference opening a catalogue page that leads back to it; the
 * index and catalogue pages keep the nav and Home; and a workshop never opens as a campaign.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { setupUser } from "@/test/user-event";
// The routes load on demand; importing them first lets each lazy() resolve at once.
import "@/features/campaigns/routes/CampaignLayout";
import "./WorkshopLayout";
import "../components/WarbandsSection";
import "../components/WorkshopList";
import "../components/ListsSection";
import "@/features/special/routes/BoonsBanes";
import "@/features/spells/routes/Spells";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

const WORKSHOP = campaignSummary({
  id: 13,
  name: "Workshop",
  kind: "workshop",
  join_code: "",
  capabilities: { edit_catalogue: true },
});

const TEMPLATE = {
  id: 90,
  campaign_id: 13,
  setting_id: null,
  name: "Night Watch",
  slug: "night-watch",
  starting_gold: 500,
  gold: 500,
  max_models: 15,
  most_warriors: 15,
  variants: [],
  source: "",
  link_url: "",
  in_play: true,
  types: [
    {
      id: 10,
      name: "Reiklanders",
      slug: "reiklanders",
      source_code: "",
      setting_id: null,
      campaign_id: null,
      variant: "",
      archived: false,
      in_play: true,
    },
  ],
  rules: [{ id: 1, title: "Watchmen", description: "Alert.", variant: "", warband_type_id: null }],
  lists: [],
  upgrades: [],
  fighters: [],
};

/** The page's one way back (the site's own Home link aside), led by its chevron. */
const backLink = () => {
  const links = screen
    .getAllByRole("link")
    .filter((link) => link.querySelector(".lucide-chevron-left"));
  expect(links).toHaveLength(1);
  return links[0];
};

beforeEach(() => {
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on("GET /campaigns/13/", WORKSHOP);
  fakeApi.on("GET /workshop/", {
    id: 13,
    warbands: [],
    lists: [
      {
        id: 90,
        campaign_id: 13,
        name: "Night Watch",
        warband_types: [{ id: 10, name: "Reiklanders", variant: "" }],
        variants: [],
        share_code: "WTCH2345",
        updated_at: "2026-11-25T10:00:00Z",
      },
    ],
  });
  fakeApi.on("GET /warband-templates/90/", TEMPLATE);
  fakeApi.on("GET /special/?campaign_id=13", []);
  fakeApi.on("GET /spells/?campaign_id=13", []);
});

afterEach(() => {
  cleanupApps();
});

describe("my workshop's pages", () => {
  it("shows a list on its own, with its code, Reference and Edit list and the way back", async () => {
    renderApp("/workshop/13/lists/90");

    const heading = await screen.findByRole("heading", { name: "Night Watch", level: 1 });
    const header = heading.closest("header") as HTMLElement;
    expect(header).not.toHaveTextContent("Reiklanders"); // William, 26 Nov 2026: no types line
    expect(header).not.toHaveTextContent("Warband list");
    expect(within(header).getByText("WTCH2345")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Edit list" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Reference" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Watchmen" })).toBeInTheDocument();
    // focused on the list: the one way back, to the workshop's lists, and no nav
    expect(backLink()).toHaveTextContent("Workshop");
    expect(backLink()).toHaveAttribute("href", "/workshop/13/lists");
    expect(screen.queryByRole("navigation", { name: "Workshop" })).toBeNull();
    // no campaign shell: no rail, no battles
    expect(screen.queryByRole("navigation", { name: "Campaign" })).toBeNull();
    expect(screen.queryByText("Battles")).toBeNull();
  });

  it("opens a reference page from the list's Reference, which leads back to the list", async () => {
    const user = setupUser();
    const app = renderApp("/workshop/13/lists/90");

    await user.click(await screen.findByRole("button", { name: "Reference" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Items",
      "Skills",
      "Spells",
      "Specials",
      "Beasts",
      "Hired swords",
      "Dramatis personae",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Specials" }));

    await waitFor(() => expect(app.location().pathname).toBe("/workshop/13/boons-banes"));
    await screen.findByRole("link", { name: "Night Watch" });
    expect(backLink()).toHaveTextContent("Night Watch");
    expect(backLink()).toHaveAttribute("href", "/workshop/13/lists/90");
    // the other references stay a tap away, each keeping the way back; the workshop's own parts don't
    const nav = screen.getByRole("navigation", { name: "Workshop" });
    expect(within(nav).queryByRole("link", { name: "Warbands" })).toBeNull();
    expect(within(nav).queryByRole("link", { name: "Lists" })).toBeNull();
    await user.click(within(nav).getByRole("link", { name: "Spells" }));
    await waitFor(() => expect(app.location().pathname).toBe("/workshop/13/spells"));
    await user.click(await screen.findByRole("link", { name: "Night Watch" }));

    await waitFor(() => expect(app.location().pathname).toBe("/workshop/13/lists/90"));
    expect(await screen.findByRole("heading", { name: "Night Watch", level: 1 })).toBeVisible();
  });

  it.each([
    ["the warbands", "/workshop/13", "Warbands"],
    ["the lists", "/workshop/13/lists", "Lists"],
    ["a reference page opened directly", "/workshop/13/boons-banes", "Specials"],
  ])("keeps the nav and the way Home on %s", async (_page, path, current) => {
    renderApp(path);

    const nav = await screen.findByRole("navigation", { name: "Workshop" });
    expect(within(nav).getByRole("link", { name: current })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(within(nav).getByRole("link", { name: "Warbands" })).toBeInTheDocument();
    expect(backLink()).toHaveTextContent("Home");
    expect(backLink()).toHaveAttribute("href", "/campaigns");
    expect(screen.queryByRole("button", { name: "Reference" })).toBeNull();
  });

  it("never opens as a campaign: a campaign page of it goes to the workshop's own", async () => {
    const app = renderApp("/campaigns/13/battles");

    expect(await screen.findByRole("heading", { name: "Warbands" })).toBeInTheDocument();
    expect(app.location().pathname).toBe("/workshop/13");
  });
});
