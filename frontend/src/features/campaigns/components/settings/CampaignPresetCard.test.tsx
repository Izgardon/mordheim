/**
 * Settings → Campaign preset: which published campaign this one plays. Changing it says what it
 * will set, and what it will swap, before it saves -- and the change itself does the swap, so
 * there is no button underneath to press afterwards (William, 20 Nov 2026).
 */
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import CampaignPresetCard from "./CampaignPresetCard";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { warning: vi.fn(), error: vi.fn() }) }));

const campaign = campaignSummary({ preset_id: null });
const PATCH = `PATCH /campaigns/${campaign.id}/`;
const SETS = [
  {
    field: "enable_locations",
    label: "Trade locations",
    value: true,
    text: "on",
    departure: "Mutiny in Marienburg sets Trade locations: on.",
  },
  {
    field: "max_heroes",
    label: "Most heroes",
    value: 6,
    text: "6",
    departure: "Mutiny in Marienburg sets Most heroes: 6.",
  },
];
const PRESETS = [
  {
    id: 1,
    slug: "mordheim",
    name: "Mordheim",
    sort_order: 1,
    setting_ids: [],
    setting_names: [],
    sets: [],
    rule_count: 0,
    chart_count: 0,
    location_count: 0,
    encampment_count: 0,
  },
  {
    id: 2,
    slug: "mutiny-in-marienburg",
    name: "Mutiny in Marienburg",
    sort_order: 12,
    setting_ids: [9],
    setting_names: ["Mutiny in Marienburg"],
    sets: SETS,
    rule_count: 18,
    chart_count: 4,
    location_count: 0,
    encampment_count: 9,
  },
];

const state = (overrides: object = {}) => ({
  preset_id: null,
  preset_name: "",
  sets: [],
  departures: [],
  rule_count: 0,
  chart_count: 0,
  ...overrides,
});

beforeEach(() => {
  fakeApi.reset();
  fakeApi.on("GET /campaign-presets/", PRESETS);
  fakeApi.on(`GET /campaigns/${campaign.id}/preset/`, state());
  fakeApi.on(PATCH, (body: object) => ({ ...campaign, ...body }));
});

describe("the campaign preset", () => {
  // William, 1 Dec 2026: it read "None" while the presets loaded, as if it played none
  it("shows a loading row, never None, until the presets are read", async () => {
    fakeApi.reset();
    fakeApi.on(`GET /campaigns/${campaign.id}/preset/`, state());
    renderWithQueryClient(<CampaignPresetCard campaign={{ ...campaign, preset_id: 2 }} />);

    expect(screen.getByRole("status", { name: "Loading the presets" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Published campaign" })).toBeNull();
    expect(screen.queryByText("None")).toBeNull();
  });

  it("lists the published campaigns and says what a change will set before saving it", async () => {
    const user = setupUser();
    renderWithQueryClient(<CampaignPresetCard campaign={campaign} />);

    const picker = await screen.findByRole("combobox", { name: "Published campaign" });
    expect(await screen.findByRole("option", { name: "Mordheim" })).toBeInTheDocument();
    // William, 29 Dec 2026: "None shouldnt be an option on campaign setting and does nothing"
    expect(screen.queryByRole("option", { name: "None" })).toBeNull();
    expect(screen.getByRole("option", { name: "Pick a campaign" })).toBeDisabled();
    await user.selectOptions(picker, "2");

    expect(await screen.findByText("Play Mutiny in Marienburg?")).toBeInTheDocument();
    expect(screen.getByText("It sets Trade locations on · Most heroes 6.")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Its 18 rules, 4 charts and 9 encampments are copied in, and the ones the campaign still holds/
      )
    ).toBeInTheDocument();
    expect(screen.getByText(/Anything you wrote or edited stays/)).toBeInTheDocument();
    expect(fakeApi.bodyOf(PATCH)).toBeUndefined();

    await user.click(screen.getByRole("button", { name: "Change" }));
    await waitFor(() => expect(fakeApi.bodyOf(PATCH)).toEqual({ preset_id: 2 }));
  });

  it("has no button to add or swap the rules: the change did it", async () => {
    fakeApi.on(
      `GET /campaigns/${campaign.id}/preset/`,
      state({
        preset_id: 2,
        preset_name: "Mutiny in Marienburg",
        sets: SETS,
        rule_count: 18,
        chart_count: 4,
      })
    );
    renderWithQueryClient(<CampaignPresetCard campaign={{ ...campaign, preset_id: 2 }} />);

    expect(await screen.findByRole("button", { name: /^What it sets/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Swap rules|Add its/ })).not.toBeInTheDocument();
  });

  it("folds what it sets under their names, each with its value once opened", async () => {
    const user = setupUser();
    fakeApi.on(
      `GET /campaigns/${campaign.id}/preset/`,
      state({ preset_id: 2, preset_name: "Mutiny in Marienburg", sets: SETS })
    );
    renderWithQueryClient(<CampaignPresetCard campaign={{ ...campaign, preset_id: 2 }} />);

    const fold = await screen.findByRole("button", { name: /^What it sets/ });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    expect(fold).toHaveTextContent("Trade locations and Most heroes");
    await user.click(fold);

    const sets = screen.getByRole("group", { name: "What it sets" });
    expect(within(sets).getByText("Most heroes").nextElementSibling).toHaveTextContent("6");
  });

  it("shows a departure from it while folded, in the server's words", async () => {
    fakeApi.on(
      `GET /campaigns/${campaign.id}/preset/`,
      state({
        preset_id: 2,
        preset_name: "Mutiny in Marienburg",
        sets: SETS,
        departures: [
          {
            field: "max_heroes",
            label: "Most heroes",
            message: "Mutiny in Marienburg sets Most heroes: 6.",
          },
        ],
      })
    );
    renderWithQueryClient(<CampaignPresetCard campaign={{ ...campaign, preset_id: 2 }} />);

    const lines = await screen.findAllByText("Mutiny in Marienburg sets Most heroes: 6.");
    expect(lines.filter((line) => !line.closest("[hidden]"))).toHaveLength(1);
  });

  it("says when the published campaign sets nothing", async () => {
    fakeApi.on(
      `GET /campaigns/${campaign.id}/preset/`,
      state({ preset_id: 1, preset_name: "Mordheim" })
    );
    renderWithQueryClient(<CampaignPresetCard campaign={{ ...campaign, preset_id: 1 }} />);

    expect(await screen.findByText("Mordheim sets nothing.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^What it sets/ })).not.toBeInTheDocument();
  });
});
