/**
 * The overview's Start battle and Report a result, on the real routes over the fake API server:
 * they open the one dialog the campaign layout holds, with the campaign's players to pick from.
 * While you are in a battle, Start battle reads Rejoin and goes there (William), and no other
 * battle is offered while one of yours is open (William, 2 Dec 2026: the server's
 * `capabilities.start_battle`); a player fighting a battle can't be picked (one battle at a time).
 */
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CampaignPlayer } from "@/features/campaigns/types/campaign-types";
import { ApiError } from "@/lib/api-client";
import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignFor, campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { HUNT, POOL } from "@/test/scenario-fixtures";
import { setupUser } from "@/test/user-event";

// The campaign's routes load on demand; importing them first lets each lazy() resolve at once.
import "@/features/campaigns/routes/CampaignLayout";
import "@/features/campaigns/routes/Overview";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
// the phone's layout for the tests that ask for it (`phone = true`)
let phone = false;
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => phone }));

const BASE = `/campaigns/${CAMPAIGN_ID}`;

const player = (id: number, name: string, warband: string): CampaignPlayer => ({
  id,
  name,
  warband: { id: id + 100, name: warband, type_name: "Reiklanders", wins: 0, losses: 0 },
});
const PLAYERS = [player(RAIDER.id, "Raider", "Iron Vultures"), player(9, "Mira", "Night Razors")];

beforeEach(() => {
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET ${BASE}/`, campaignSummary());
  fakeApi.on(`GET ${BASE}/players/`, PLAYERS);
  fakeApi.on(`GET ${BASE}/battle-history/`, []);
  fakeApi.on(`GET ${BASE}/battles/?open=1`, []);
});

afterEach(() => {
  cleanupApps();
});

describe("the overview's battle buttons", () => {
  it("Start battle opens Start a battle, the campaign's players listed", async () => {
    const user = setupUser();
    renderApp(BASE);

    await user.click(await screen.findByRole("button", { name: "Start battle" }));

    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
    expect(within(dialog).getByText("You · Iron Vultures")).toBeInTheDocument();
    expect(within(dialog).getByText("Mira · Night Razors")).toBeInTheDocument();
  });

  it("Report a result opens Report a result", async () => {
    const user = setupUser();
    renderApp(BASE);

    await user.click(await screen.findByRole("button", { name: "Report a result" }));

    expect(await screen.findByRole("dialog", { name: "Report a result" })).toBeInTheDocument();
  });
});

/** Battle 31, in its fight, and you in it. */
const IN_BATTLE = {
  battle: {
    id: 31,
    campaign_id: CAMPAIGN_ID,
    status: "active",
    flow_type: "normal",
    scenario: "Street Fight",
    number: 6,
  },
  participants: [{ user: { id: RAIDER.id }, status: "in_battle" }],
  viewer: { participant_status: "in_battle", unfinished: true, page: "active" },
};

/** The campaign as the server answers it while a battle of yours is open: no other battle. */
const BATTLE_OPEN = () =>
  campaignSummary({ capabilities: { ...campaignSummary().capabilities, start_battle: false } });

describe("the overview's Start battle while you are in a battle", () => {
  beforeEach(() => {
    fakeApi.on(`GET ${BASE}/`, BATTLE_OPEN());
    fakeApi.on(`GET ${BASE}/battles/?open=1`, [IN_BATTLE]);
  });

  it("reads Rejoin and goes to your battle, Report a result unchanged", async () => {
    const user = setupUser();
    const app = renderApp(BASE);

    const rejoin = await screen.findByRole("link", { name: "Rejoin" });
    expect(screen.queryByRole("button", { name: "Start battle" })).toBeNull();
    expect(screen.getByRole("button", { name: "Report a result" })).toBeInTheDocument();
    expect(screen.queryByText(/You have an unfinished battle/)).toBeNull();

    await user.click(rejoin);

    expect(app.location().pathname).toBe(`${BASE}/battles/31/active`);
  });

  it("offers no other battle from the ⋯ menu while you fight (one battle at a time)", async () => {
    const user = setupUser();
    renderApp(BASE);
    await screen.findByRole("link", { name: "Rejoin" });

    await user.click(screen.getByRole("button", { name: "More campaign actions" }));

    expect(await screen.findByRole("menuitem", { name: "Campaign settings" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Start another battle" })).toBeNull();
  });
});

// William, 2 Dec 2026: "Why does it let me start another battle, it shouldnt give me that option, I
// must cancel mine or refuse the first invite"
describe("the overview's Start battle while you have a battle open", () => {
  const invited = {
    ...IN_BATTLE,
    battle: { ...IN_BATTLE.battle, status: "inviting" },
    participants: [{ user: { id: RAIDER.id }, status: "invited" }],
    viewer: { participant_status: "invited", unfinished: true, page: "prebattle" },
  };

  it("offers no other battle while you are invited to one", async () => {
    fakeApi.on(`GET ${BASE}/`, BATTLE_OPEN());
    fakeApi.on(`GET ${BASE}/battles/?open=1`, [invited]);
    const user = setupUser();
    renderApp(BASE);
    await screen.findByRole("link", { name: "Answer the invitation" });

    await user.click(screen.getByRole("button", { name: "More campaign actions" }));

    expect(await screen.findByRole("menuitem", { name: "Campaign settings" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Start another battle" })).toBeNull();
  });

  it("keeps Start another battle in reach from a post battle whose battle has ended", async () => {
    const postgame = {
      ...IN_BATTLE,
      battle: { ...IN_BATTLE.battle, status: "ended" },
      participants: [{ user: { id: RAIDER.id }, status: "finished_battle" }],
      viewer: { participant_status: "finished_battle", unfinished: true, page: "postbattle" },
    };
    fakeApi.on(`GET ${BASE}/battles/?open=1`, [postgame]);
    const user = setupUser();
    renderApp(BASE);
    await screen.findByRole("link", { name: "To the post battle" });

    await user.click(screen.getByRole("button", { name: "More campaign actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Start another battle" }));

    expect(await screen.findByRole("dialog", { name: "Start a battle" })).toBeInTheDocument();
  });

  it("keeps Start battle iron while you have no warband, raising one being the main action", async () => {
    fakeApi.on(`GET /warbands/?campaign_id=${CAMPAIGN_ID}`, []);
    renderApp(BASE);

    expect(await screen.findByRole("link", { name: "Raise your warband" })).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start battle" });
    expect(start.className).not.toMatch(/bg-fill-ember/);
  });

  it("says nobody else has a warband yet, with no Who plays whom, before anyone else raises one", async () => {
    fakeApi.on(`GET ${BASE}/players/`, [PLAYERS[0], { id: 9, name: "Mira", warband: null }]);
    const user = setupUser();
    renderApp(BASE);

    await user.click(await screen.findByRole("button", { name: "Start battle" }));

    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
    expect(within(dialog).getByText("Nobody else has raised a warband yet.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Who plays whom" })).toBeNull();
  });

  it("shows the server's refusal and reads your battles again", async () => {
    const detail =
      "You're invited to Battle 6 (Street Fight). Decline it before starting another battle.";
    fakeApi.fail(
      `POST ${BASE}/battles/`,
      new ApiError(detail, 400, { detail, code: "battle_open" })
    );
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Start battle" }));
    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
    await user.type(within(dialog).getByRole("combobox", { name: "Scenario" }), "Ambush");
    await user.click(within(dialog).getByText("Mira · Night Razors"));
    const reads = fakeApi.countOf(`GET ${BASE}/battles/?open=1`);
    fakeApi.on(`GET ${BASE}/battles/?open=1`, [invited]);

    await user.click(within(dialog).getByRole("button", { name: "Start battle" }));

    expect(await within(dialog).findByText(detail)).toBeInTheDocument();
    await waitFor(() => expect(fakeApi.countOf(`GET ${BASE}/battles/?open=1`)).toBe(reads + 1));
  });
});

describe("Start a battle's players", () => {
  const busy = (id: number, name: string, fields: Partial<CampaignPlayer>): CampaignPlayer => ({
    ...player(id, name, `${name}'s band`),
    battle_busy: true,
    battle_busy_battle_number: 6,
    ...fields,
  });

  beforeEach(() => {
    fakeApi.on(`GET ${BASE}/players/`, [
      ...PLAYERS,
      busy(10, "Olga", { battle_busy_participant_status: "in_battle", battle_fighting: true }),
      busy(11, "Pia", { battle_busy_participant_status: "invited" }),
      busy(12, "Rex", { battle_busy_participant_status: "finished_battle" }),
    ]);
  });

  const row = (dialog: HTMLElement, text: string) =>
    within(dialog).getByText(text).closest("label") as HTMLElement;

  it("can't pick a player fighting a battle; one in a pre-battle or a post-game can be", async () => {
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Start battle" }));
    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });

    const olga = row(dialog, "Olga · Olga's band");
    expect(within(olga).getByRole("checkbox")).toBeDisabled();
    expect(olga).toHaveTextContent("In battle 6");
    expect(row(dialog, "Pia · Pia's band")).toHaveTextContent("Before battle 6");
    expect(row(dialog, "Rex · Rex's band")).toHaveTextContent("Post battle");
    await user.click(within(row(dialog, "Pia · Pia's band")).getByRole("checkbox"));
    expect(within(row(dialog, "Pia · Pia's band")).getByRole("checkbox")).toBeChecked();
  });

  it("can name him in a result already played", async () => {
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Report a result" }));
    const dialog = await screen.findByRole("dialog", { name: "Report a result" });

    const olga = row(dialog, "Olga · Olga's band");
    expect(within(olga).getByRole("checkbox")).toBeEnabled();
    expect(olga).toHaveTextContent("In battle 6");
  });

  it("starts a battle as a scenario drawn from the campaign's whole list", async () => {
    // William, 24 Nov 2026: a picker over the list, Random scenario, and no link box
    fakeApi.on(`GET ${BASE}/scenarios/`, [HUNT, POOL]);
    fakeApi.on(`POST ${BASE}/scenarios/random/`, HUNT);
    fakeApi.on(`POST ${BASE}/battles/`, { battle: { id: 99 }, participants: [], events: [] });
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Start battle" }));
    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
    expect(within(dialog).queryByText(/Scenario link/)).toBeNull();
    await user.click(within(row(dialog, "Mira · Night Razors")).getByRole("checkbox"));

    await user.click(within(dialog).getByRole("button", { name: "Random scenario" }));
    expect(
      await within(dialog).findByRole("button", { name: /Scenario: Wyrdstone Hunt/ })
    ).toBeInTheDocument();
    expect(fakeApi.bodyOf(`POST ${BASE}/scenarios/random/`)).toBeUndefined(); // whoever plays
    await user.click(within(dialog).getByRole("button", { name: "Start battle" }));

    await waitFor(() =>
      expect(fakeApi.bodyOf(`POST ${BASE}/battles/`)).toMatchObject({
        scenario: "Wyrdstone Hunt",
        scenario_id: 11,
      })
    );
  });

  it("shows the server's refusal when a player's fight began meanwhile", async () => {
    const detail = "Mira is already fighting in Battle 7.";
    fakeApi.fail(
      `POST ${BASE}/battles/`,
      new ApiError(detail, 400, { detail, code: "player_in_battle" })
    );
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Start battle" }));
    const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
    await user.type(within(dialog).getByRole("combobox", { name: "Scenario" }), "Ambush");
    await user.click(within(row(dialog, "Mira · Night Razors")).getByRole("checkbox"));
    const reads = fakeApi.countOf(`GET ${BASE}/players/`);

    await user.click(within(dialog).getByRole("button", { name: "Start battle" }));

    expect(await within(dialog).findByText(detail)).toBeInTheDocument();
    // the players are read again, so she shows as fighting
    await waitFor(() => expect(fakeApi.countOf(`GET ${BASE}/players/`)).toBe(reads + 1));
  });
});

// William, 8 Nov 2026: "lets move the campaign rules underneath the info bar like in the warband
// page but on overview"; 19 Nov 2026: "in campaign page let us just link to that page rather than
// show the rules there"
describe("the overview's campaign rules link", () => {
  it("sits right under the info bar and says how much is there", async () => {
    fakeApi.on(`GET ${BASE}/campaign-rules/`, [
      {
        id: 4,
        campaign_id: CAMPAIGN_ID,
        kind: "campaign",
        title: "Curfew",
        body: "No warband leaves.",
        umbrella: "",
        order: 0,
      },
      {
        id: 5,
        campaign_id: CAMPAIGN_ID,
        kind: "battle",
        title: "Fog",
        body: "It hides.",
        umbrella: "Weather",
        order: 1,
      },
    ]);
    fakeApi.on(`GET ${BASE}/campaign-charts/`, [
      {
        id: 9,
        campaign_id: CAMPAIGN_ID,
        title: "Monsters",
        description: "",
        dice: "2D6",
        note: "",
        umbrella: "",
        order: 0,
        rows: [],
      },
    ]);
    renderApp(BASE);

    // the rail has a Campaign rules link of its own, so this looks only at the page's own row
    const row = await screen.findByRole("region", { name: "Campaign rules and charts" });
    const link = within(row).getByRole("link", { name: /Campaign rules/ });
    // in the links' row with Scenarios (side by side on a phone), right under the header; the
    // stats line is gone (William, 2 Dec 2026: "I think we remove the line of battles, kills etc.")
    expect(row.parentElement).toHaveAttribute("data-testid", "overview-links");
    expect(screen.queryByText("Heroes lost")).toBeNull();
    expect(link).toHaveAttribute("href", `/campaigns/${CAMPAIGN_ID}/campaign-rules`);
    // its name on one line, nothing under it (William, 25 Nov 2026)
    expect(link).toHaveTextContent(/^Campaign rules$/);
    // the rules themselves are read on that page now, not here
    expect(screen.queryByText("No warband leaves.")).toBeNull();
  });

  it("says nothing to a player of a campaign with no rules or charts", async () => {
    fakeApi.on(`GET ${BASE}/`, campaignFor("player"));
    fakeApi.on(`GET ${BASE}/campaign-rules/`, []);
    fakeApi.on(`GET ${BASE}/campaign-charts/`, []);
    renderApp(BASE);

    await screen.findByRole("heading", { level: 1 });
    await waitFor(() => expect(fakeApi.countOf(`GET ${BASE}/campaign-rules/`)).toBe(1));
    expect(screen.queryByRole("region", { name: "Campaign rules and charts" })).toBeNull();
  });
});

// William, 29 Nov 2026: "remove it from web nav, make sure there is a link in overview page on web";
// 3 Dec 2026, of the links row's button: "remove this campaign page button on web"
describe("the overview's way to All battles on the web", () => {
  it("is a link in the Battles section's head, with no button beside the scenarios", async () => {
    renderApp(BASE);

    const battles = await screen.findByRole("region", { name: "Battles" });
    expect(screen.queryByRole("region", { name: "All battles" })).toBeNull();
    expect(within(battles).getByRole("link", { name: "All battles" })).toHaveAttribute(
      "href",
      `${BASE}/battles`
    );
  });
});

// William, 2 Dec 2026: "The encampments and map could be similar buttons to rules and scenarios"
describe("the overview's Encampments and Campaign map links", () => {
  it("lead to each page while it is on, and are left out while it is off", async () => {
    fakeApi.on(`GET ${BASE}/`, campaignSummary({ enable_encampments: true, enable_map: true }));
    renderApp(BASE);

    const links = await screen.findByTestId("overview-links");
    expect(await within(links).findByRole("link", { name: "Encampments" })).toHaveAttribute(
      "href",
      `${BASE}/encampments`
    );
    expect(within(links).getByRole("link", { name: "Campaign map" })).toHaveAttribute(
      "href",
      `${BASE}/map`
    );
  });

  it("are left out while the pages are off", async () => {
    renderApp(BASE);

    const links = await screen.findByTestId("overview-links");
    await within(links).findByRole("link", { name: "Scenarios" });
    expect(within(links).queryByRole("link", { name: "Encampments" })).toBeNull();
    expect(within(links).queryByRole("link", { name: "Campaign map" })).toBeNull();
  });
});

// William, 24 Dec 2026, picking the skyline's mock-up: "1. lets go"
describe("the city behind the overview's header", () => {
  const skyline = async () => {
    await screen.findByRole("button", { name: "Report a result" });
    return document.querySelector("[data-skyline]")?.getAttribute("data-skyline");
  };

  it("burns while a player fights a battle", async () => {
    fakeApi.on(`GET ${BASE}/players/`, [
      PLAYERS[0],
      { ...PLAYERS[1], battle_busy: true, battle_fighting: true },
    ]);
    renderApp(BASE);

    expect(await skyline()).toBe("burning");
  });

  it("stands at dusk while a battle is only being set up or in its post battle", async () => {
    fakeApi.on(`GET ${BASE}/players/`, [
      { ...PLAYERS[0], battle_busy: true, battle_busy_participant_status: "invited" },
      { ...PLAYERS[1], battle_busy: true, battle_busy_participant_status: "finished_battle" },
    ]);
    renderApp(BASE);

    expect(await skyline()).toBe("dusk");
  });
});

describe("the overview's ⋯ menu", () => {
  it('offers no export (William, 2 Dec 2026: "Lets also remove export campaign option for now")', async () => {
    const user = setupUser();
    renderApp(BASE);

    await user.click(await screen.findByRole("button", { name: "More campaign actions" }));

    expect(await screen.findByRole("menuitem", { name: "Campaign settings" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Export/ })).toBeNull();
  });
});

describe("the overview on a phone (William, 25 Nov 2026)", () => {
  afterEach(() => {
    phone = false;
  });

  it("heads with the battle turn and who is ready", async () => {
    phone = true;
    renderApp(BASE);

    const ready = await screen.findByRole("region", { name: "Who is ready" });
    expect(within(ready).getByText("Battle turn 4")).toBeInTheDocument();
    expect(within(ready).getByText("2 of 2 ready")).toBeInTheDocument();
    expect(ready).not.toHaveTextContent("Between battles");
  });

  it("puts the links two to a row, and View full battle logs over the battles", async () => {
    phone = true;
    renderApp(BASE);

    const links = await screen.findByTestId("overview-links");
    expect(links).toHaveClass("grid", "grid-cols-2");
    await setupUser().click(await screen.findByRole("tab", { name: "Battles" }));
    const button = await screen.findByRole("link", { name: "View full battle logs" });
    expect(button).toHaveAttribute("href", `/campaigns/${CAMPAIGN_ID}/battles`);
  });
});
