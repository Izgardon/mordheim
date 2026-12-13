/**
 * The warband page's workshop parts (apps/workshop): my own warband in a campaign offers Copy to
 * my workshop, which opens the copy there; a workshop's warband shows its code and its running cost
 * alone (no budget: William, 27 Nov 2026), offers no copy and no rating breakdown, and Settings:
 * its name, type and most warriors. The menu holds none of the campaign's pages. It has the page to
 * itself, with the way back to the workshop (William, 7 Dec 2026: "it should be fully focused on
 * that one"), and its Reference opens a workshop catalogue page that leads back to it.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { setupUser } from "@/test/user-event";

import "@/features/campaigns/routes/CampaignLayout";
import "@/features/workshop/routes/WorkshopLayout";
import "./Warband";
import "./WarbandPrint";
import "@/features/special/routes/BoonsBanes";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
const media = vi.hoisted(() => ({ phone: false }));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => media.phone }));

const WORKSHOP_ID = 90;

const sheet = (id: number, campaignId: number, workshop: boolean) => ({
  warband: {
    id,
    name: "Iron Vultures",
    campaign_id: campaignId,
    user_id: RAIDER.id,
    warband_type: { id: 3, name: "Reiklanders" },
    max_units: 15,
  },
  summary: {
    gold: 120,
    rating: 0,
    resources: [],
    workshop: workshop ? { cost: 380 } : null,
  },
  capabilities: { edit: true, manage_items: true, workshop, trade: false },
  rules: [],
  heroes: [],
  henchmen_groups: [],
  hirelings: [],
  workshop: workshop ? { cost: 380, share_code: "VLTR2345" } : null,
});

const openMenu = async (user: ReturnType<typeof setupUser>) =>
  user.click(await screen.findByRole("button", { name: "More warband actions" }));

beforeEach(() => {
  media.phone = false;
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignSummary());
  fakeApi.on(
    `GET /campaigns/${WORKSHOP_ID}/`,
    campaignSummary({ id: WORKSHOP_ID, kind: "workshop", name: "Workshop" })
  );
  fakeApi.on("GET /warbands/9/sheet/", sheet(9, CAMPAIGN_ID, false));
  fakeApi.on("GET /warbands/41/sheet/", sheet(41, WORKSHOP_ID, true));
  fakeApi.on(`GET /special/?campaign_id=${WORKSHOP_ID}`, []);
});

afterEach(() => {
  cleanupApps();
});

describe("the warband page and the workshop", () => {
  it("copies my own campaign warband into my workshop and opens the copy there", async () => {
    fakeApi.on("POST /warbands/9/to-workshop/", {
      id: 41,
      campaign_id: WORKSHOP_ID,
      name: "Iron Vultures",
      warband_type: { id: 3, name: "Reiklanders" },
      template_id: 5,
      no_list: false,
      share_code: "VLTR2345",
      updated_at: "2026-11-26T10:00:00Z",
      kind: "warband",
      warnings: [],
    });
    const user = setupUser();
    const app = renderApp(`/campaigns/${CAMPAIGN_ID}/warbands/9`);

    await openMenu(user);
    await user.click(await screen.findByRole("menuitem", { name: "Copy to my workshop" }));

    await waitFor(() =>
      expect(app.location().pathname).toBe(`/workshop/${WORKSHOP_ID}/warbands/41`)
    );
    expect(await screen.findByText("VLTR2345")).toBeInTheDocument();
  });

  // William, 2 Dec 2026: "This menu is too busy": the rating's breakdown opens from its stat,
  // and "encampments and map should be a campaign page not warband page link"
  it.each([
    ["a phone", true],
    ["the web", false],
  ])(
    "keeps the rating breakdown, the encampments and the map out of the menu on %s",
    async (_on, phone) => {
      media.phone = phone;
      fakeApi.on(
        `GET /campaigns/${CAMPAIGN_ID}/`,
        campaignSummary({ enable_encampments: true, enable_map: true })
      );
      const user = setupUser();
      renderApp(`/campaigns/${CAMPAIGN_ID}/warbands/9`);

      await openMenu(user);
      const menu = await screen.findByRole("menu");
      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent)
      ).toEqual(["Hall of the Fallen", "Print", "Copy to my workshop"]);
      await user.keyboard("{Escape}");
      await user.click(screen.getByRole("button", { name: /^Rating 0/ }));
      expect(await screen.findByRole("dialog", { name: "Warband rating" })).toBeInTheDocument();
    }
  );

  // William, 2 Dec 2026, feature idea 3: the printable roster, from the menu, phone and web
  it.each([
    ["a campaign's", `/campaigns/${CAMPAIGN_ID}/warbands/9`],
    ["a workshop's", `/workshop/${WORKSHOP_ID}/warbands/41`],
  ])(
    "prints %s warband from its menu's Print, which opens the print view and prints",
    async (_name, path) => {
      const print = vi.fn();
      vi.stubGlobal("print", print);
      const user = setupUser();
      const app = renderApp(path);

      await openMenu(user);
      await user.click(await screen.findByRole("menuitem", { name: "Print" }));

      await waitFor(() => expect(app.location().pathname).toBe(`${path}/print`));
      expect(
        await screen.findByRole("heading", { level: 1, name: "Iron Vultures" })
      ).toBeInTheDocument();
      await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
      vi.unstubAllGlobals();
    }
  );

  // William, 13 Dec 2026: the Hall of the Fallen is a page from the menu, not a tab
  it("opens the Hall of the Fallen from its menu, the dead as their cards", async () => {
    fakeApi.on("GET /warbands/9/fallen/", {
      warband: { id: 9, name: "Iron Vultures" },
      fallen: [],
    });
    const user = setupUser();
    const app = renderApp(`/campaigns/${CAMPAIGN_ID}/warbands/9`);

    await openMenu(user);
    await user.click(await screen.findByRole("menuitem", { name: "Hall of the Fallen" }));

    await waitFor(() =>
      expect(app.location().pathname).toBe(`/campaigns/${CAMPAIGN_ID}/warbands/9/fallen`)
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Hall of the Fallen" })
    ).toBeInTheDocument();
    expect(await screen.findByText("None have fallen.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Iron Vultures" })).toHaveAttribute(
      "href",
      `/campaigns/${CAMPAIGN_ID}/warbands/9`
    );
  });

  it("shows a workshop warband with its code and its running cost alone, and offers no copy", async () => {
    const user = setupUser();
    renderApp(`/workshop/${WORKSHOP_ID}/warbands/41`);

    expect(await screen.findByText("VLTR2345")).toBeInTheDocument();
    expect(screen.getByText("380")).toHaveTextContent(/^380 gc$/);
    expect(screen.queryByText(/\/ 500/)).toBeNull();
    expect(screen.queryByText("Gold")).toBeNull();
    await openMenu(user);
    expect(await screen.findByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Rating breakdown" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Copy to my workshop" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Rating/ })).toBeNull();
  });

  it("changes a workshop warband's most warriors in its Settings, with no budget to set", async () => {
    fakeApi.on("PATCH /warbands/41/", {
      ...sheet(41, WORKSHOP_ID, true).warband,
      rules_changed: null,
    });
    const user = setupUser();
    renderApp(`/workshop/${WORKSHOP_ID}/warbands/41`);

    await openMenu(user);
    await user.click(await screen.findByRole("menuitem", { name: "Settings" }));
    const dialog = await screen.findByRole("dialog", { name: "Warband settings" });
    expect(within(dialog).queryByLabelText(/Budget/)).toBeNull();
    const most = within(dialog).getByLabelText("Most warriors");
    expect(most).toHaveValue(15);
    await user.clear(most);
    await user.type(most, "12");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fakeApi.bodyOf("PATCH /warbands/41/")).toEqual({ max_units: 12 }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each([
    ["web", false],
    ["phone", true],
  ])(
    "gives a workshop warband the page to itself on the %s, its Reference leading back",
    async (_device, phone) => {
      media.phone = phone;
      const user = setupUser();
      const app = renderApp(`/workshop/${WORKSHOP_ID}/warbands/41`);

      const heading = await screen.findByRole("heading", { level: 1, name: "Iron Vultures" });
      expect(screen.queryByRole("navigation", { name: "Workshop" })).toBeNull();
      const back = screen.getByRole("link", { name: "Workshop" });
      expect(back).toHaveAttribute("href", `/workshop/${WORKSHOP_ID}`);
      const header = heading.closest("header") as HTMLElement;
      await user.click(within(header).getByRole("button", { name: "Reference" }));
      await user.click(await screen.findByRole("menuitem", { name: "Specials" }));

      await waitFor(() =>
        expect(app.location().pathname).toBe(`/workshop/${WORKSHOP_ID}/boons-banes`)
      );
      await user.click(await screen.findByRole("link", { name: "Iron Vultures" }));
      await waitFor(() =>
        expect(app.location().pathname).toBe(`/workshop/${WORKSHOP_ID}/warbands/41`)
      );
    }
  );

  it("offers no Reference on a campaign warband", async () => {
    renderApp(`/campaigns/${CAMPAIGN_ID}/warbands/9`);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Iron Vultures" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reference" })).toBeNull();
  });
});
