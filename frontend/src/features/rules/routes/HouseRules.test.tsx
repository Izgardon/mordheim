/**
 * The House rules page in its set categories (William, 30 Nov 2026: "can we update house rules to
 * have set categories, need to update the common ones as well"), on the real routes over the fake
 * API server.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignFor } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { pickOption } from "@/test/select";
import { setupUser } from "@/test/user-event";

import type { CommonRule, HouseRule } from "../types/rule-types";

import "@/features/campaigns/routes/CampaignLayout";
import "@/features/rules/routes/HouseRules";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

const PAGE = `/campaigns/${CAMPAIGN_ID}/house-rules`;
const RULES = `/campaigns/${CAMPAIGN_ID}/rules/`;

const rule = (id: number, title: string, category: string, effect_key: string | null = null) =>
  ({
    id,
    campaign_id: CAMPAIGN_ID,
    title,
    category,
    description: `${title} text.`,
    effect_key,
    created_at: "2026-11-30T10:00:00Z",
    updated_at: "2026-11-30T10:00:00Z",
  }) satisfies HouseRule;

const common = (id: string, title: string, category: string): CommonRule => ({
  id,
  title,
  category,
  description: `${title} text.`,
  effect_key: null,
});

beforeEach(() => {
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET ${RULES}`, [
    rule(1, "Miscasts", "battle"),
    rule(2, "Half Price Armour", "items", "half_price_armour"),
    rule(3, "Long winter", "campaign"),
  ]);
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanupApps();
  vi.restoreAllMocks();
});

describe("The House rules page", () => {
  it("lists the rules in their categories' order, each naming its category", async () => {
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    renderApp(PAGE);

    const winter = await screen.findByRole("button", { name: /^Long winter/ });
    const armour = screen.getByRole("button", { name: /^Half Price Armour/ });
    const miscasts = screen.getByRole("button", { name: /^Miscasts/ });
    expect(armour).toHaveTextContent("Items · Half price armour");
    expect(miscasts).toHaveTextContent("Battle");
    // Campaign, then Items, then Battle
    expect(winter.compareDocumentPosition(armour) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      armour.compareDocumentPosition(miscasts) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("opens a rule to its text alone: its head already names it, and its chevron closes it", async () => {
    const user = setupUser();
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: /^Long winter/ }));

    expect(await screen.findByText("Long winter text.")).toBeInTheDocument();
    expect(screen.getAllByText("Long winter")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  });

  it("filters by category", async () => {
    const user = setupUser();
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("player"));
    renderApp(PAGE);

    await screen.findByRole("button", { name: /^Long winter/ });
    await pickOption(user, screen.getByRole("combobox", { name: "Category" }), /^Battle/);

    expect(await screen.findByRole("button", { name: /^Miscasts/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Long winter/ })).toBeNull();
  });

  it("asks a new rule for its category and sends it", async () => {
    const user = setupUser();
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("owner"));
    fakeApi.on(`POST ${RULES}`, (body: unknown) => ({
      ...rule(9, "No running", "battle"),
      ...(body as object),
    }));
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add new" }));
    const form = screen.getByText("New Rule").parentElement!.parentElement as HTMLElement;
    const [title, description] = within(form).getAllByRole("textbox");
    await user.type(title, "No running");
    await user.type(description, "Nobody runs.");
    await user.click(within(form).getByRole("button", { name: "Add rule" }));
    expect(await within(form).findByText("Pick a category.")).toBeInTheDocument();

    await pickOption(user, within(form).getByRole("combobox", { name: "Category" }), "Battle");
    await user.click(within(form).getByRole("button", { name: "Add rule" }));

    await waitFor(() => expect(fakeApi.countOf(`POST ${RULES}`)).toBe(1));
    expect(fakeApi.bodyOf(`POST ${RULES}`)).toEqual({
      title: "No running",
      category: "battle",
      description: "Nobody runs.",
    });
  });

  it("groups the common rules by category and adds each in its own", async () => {
    const user = setupUser();
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("owner"));
    fakeApi.on(`GET ${RULES}common/`, [
      common("rout", "Rout Test Changes", "battle"),
      common("cap", "Trinket Item Cap", "items"),
    ]);
    fakeApi.on(`POST ${RULES}`, (body: unknown) => ({
      ...rule(9, "", "campaign"),
      ...(body as object),
    }));
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add new" }));
    await user.click(screen.getByRole("button", { name: "Common Rules" }));
    const dialog = await screen.findByRole("dialog", { name: "Common rules" });
    const battle = await within(dialog).findByRole("region", { name: "Battle" });
    expect(within(battle).getByText("Rout Test Changes")).toBeInTheDocument();
    expect(
      within(within(dialog).getByRole("region", { name: "Items" })).getByText("Trinket Item Cap")
    ).toBeInTheDocument();

    await user.click(within(battle).getByRole("checkbox"));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fakeApi.countOf(`POST ${RULES}`)).toBe(1));
    expect(fakeApi.bodyOf(`POST ${RULES}`)).toMatchObject({
      title: "Rout Test Changes",
      category: "battle",
    });
  });

  // William, 1 Dec 2026: the close cross the other sheets have ("Yes")
  it("closes the Common rules sheet with its cross", async () => {
    const user = setupUser();
    fakeApi.on(`GET /campaigns/${CAMPAIGN_ID}/`, campaignFor("owner"));
    fakeApi.on(`GET ${RULES}common/`, [common("rout", "Rout Test Changes", "battle")]);
    renderApp(PAGE);

    await user.click(await screen.findByRole("button", { name: "Add new" }));
    await user.click(screen.getByRole("button", { name: "Common Rules" }));
    const dialog = await screen.findByRole("dialog", { name: "Common rules" });
    await user.click(within(dialog).getByRole("button", { name: "Close panel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Common rules" })).toBeNull());
  });
});
