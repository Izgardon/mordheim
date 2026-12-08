/**
 * Who plays whom in Start a battle (William, 3 Dec 2026: "Who plays who could be good as a
 * button/view in the battle modal when initiating one. It should take everyone into account and
 * consider multiplayer battles as well."), on the real routes over the fake API server: the
 * server's suggestions in its words, and Pick fills the players, someone fighting left out.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Pairings } from "@/features/campaigns/api/pairings";
import type { CampaignPlayer } from "@/features/campaigns/types/campaign-types";
import { RAIDER, storeSession } from "@/test/auth-fixtures";
import { cleanupApps, renderApp } from "@/test/app-routes";
import { CAMPAIGN_ID, campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { fakeRealtime } from "@/test/fake-realtime";
import { setupUser } from "@/test/user-event";
import { findView, queryView } from "@/test/surface-view";

import "@/features/campaigns/routes/CampaignLayout";
import "@/features/campaigns/routes/Overview";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/realtime/client", async () => (await import("@/test/fake-realtime")).fakeClient);
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { warning: vi.fn(), error: vi.fn(), success: vi.fn() }),
  Toaster: () => null,
}));

const BASE = `/campaigns/${CAMPAIGN_ID}`;

const player = (
  id: number,
  name: string,
  fields: Partial<CampaignPlayer> = {}
): CampaignPlayer => ({
  id,
  name,
  warband: { id: id + 100, name: `${name}'s band`, type_name: "Skaven", wins: 0, losses: 0 },
  ...fields,
});
const PLAYERS = [
  player(RAIDER.id, "Raider"),
  player(9, "Mira"),
  player(10, "Olga", { battle_busy: true, battle_fighting: true, battle_busy_battle_number: 7 }),
  player(11, "Pia"),
];

const band = (id: number, name: string, lines: string[] = [], fighting = false) => ({
  warband_id: id + 100,
  user_id: id,
  player: name,
  warband: `${name}'s band`,
  type_name: "Skaven",
  rating: 100,
  games: 2,
  ready: !fighting,
  can_invite: !fighting,
  lines,
});
const PAIRINGS: Pairings = {
  you: RAIDER.id + 100,
  warbands: [
    band(RAIDER.id, "You"),
    band(9, "Mira", ["Behind by 1 game"]),
    band(10, "Olga", ["Fighting in Battle 7: can't be invited"], true),
    band(11, "Pia"),
  ],
  yours: [
    { warband_ids: [RAIDER.id + 100, 109], lines: ["12 rating apart"] },
    { warband_ids: [RAIDER.id + 100, 109, 110], lines: ["Within 30 rating"] },
  ],
  round: [
    { warband_ids: [109, 111], lines: ["Same rating"], yours: false },
    { warband_ids: [RAIDER.id + 100, 110], lines: ["Played twice already"], yours: true },
  ],
};

beforeEach(() => {
  localStorage.clear();
  fakeApi.reset();
  fakeRealtime.reset();
  vi.mocked(toast.warning).mockClear();
  storeSession(RAIDER);
  fakeApi.on("GET /auth/me/", RAIDER);
  fakeApi.on("GET /notifications/", []);
  fakeApi.on(`GET ${BASE}/`, campaignSummary());
  fakeApi.on(`GET ${BASE}/players/`, PLAYERS);
  fakeApi.on(`GET ${BASE}/battle-history/`, []);
  fakeApi.on(`GET ${BASE}/battles/?open=1`, []);
  fakeApi.on(`GET ${BASE}/battles/pairings/`, PAIRINGS);
});

afterEach(() => {
  cleanupApps();
});

const openPairings = async (user: ReturnType<typeof setupUser>, ticked?: string) => {
  renderApp(BASE);
  await user.click(await screen.findByRole("button", { name: "Start battle" }));
  const dialog = await screen.findByRole("dialog", { name: "Start a battle" });
  if (ticked) await user.click(within(dialog).getByText(ticked));
  await user.click(within(dialog).getByRole("button", { name: "Who plays whom" }));
  // it takes over Start a battle's frame, with the way back to it (William, 7 Dec 2026)
  const sheet = await findView("Who plays whom");
  expect(within(sheet).getByRole("button", { name: "Back to Start a battle" })).toBeVisible();
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  return { dialog, sheet };
};

const checkbox = (dialog: HTMLElement, text: string) =>
  within(within(dialog).getByText(text).closest("label") as HTMLElement).getByRole("checkbox");

describe("Who plays whom", () => {
  it("lists your games and a full round in the server's words", async () => {
    const user = setupUser();
    const { sheet } = await openPairings(user);

    const yours = await within(sheet).findByRole("region", { name: "Your games" });
    expect(within(yours).getAllByText("Mira · Mira's band")).toHaveLength(2);
    expect(within(yours).getAllByText("Behind by 1 game")).toHaveLength(2);
    expect(within(yours).getByText("12 rating apart")).toBeInTheDocument();
    expect(within(yours).getByText("3 players")).toBeInTheDocument();
    const round = within(sheet).getByRole("region", { name: "A full round" });
    expect(within(round).getByText("Same rating")).toBeInTheDocument();
    // only your own game in the round can be picked: you start only your own battle
    expect(within(round).getAllByRole("button", { name: "Pick" })).toHaveLength(1);
  });

  it("Pick fills the players, and the battle is sent with them", async () => {
    fakeApi.on(`POST ${BASE}/battles/`, { battle: { id: 99 }, participants: [], events: [] });
    const user = setupUser();
    const { dialog, sheet } = await openPairings(user);
    const yours = await within(sheet).findByRole("region", { name: "Your games" });

    await user.click(within(yours).getAllByRole("button", { name: "Pick" })[0]);

    await waitFor(() => expect(queryView("Who plays whom")).toBeNull());
    expect(checkbox(dialog, "Mira · Mira's band")).toBeChecked();
    expect(checkbox(dialog, "Pia · Pia's band")).not.toBeChecked();
    await user.type(within(dialog).getByRole("combobox", { name: "Scenario" }), "Ambush");
    await user.click(within(dialog).getByRole("button", { name: "Start battle" }));
    await waitFor(() =>
      expect(fakeApi.bodyOf(`POST ${BASE}/battles/`)).toMatchObject({
        participant_user_ids: [9, RAIDER.id],
      })
    );
  });

  it("a three-player pick leaves out someone fighting, and says why", async () => {
    const user = setupUser();
    const { dialog, sheet } = await openPairings(user, "Pia · Pia's band");
    const yours = await within(sheet).findByRole("region", { name: "Your games" });

    await user.click(within(yours).getAllByRole("button", { name: "Pick" })[1]);

    expect(toast.warning).toHaveBeenCalledWith("Olga · Fighting in Battle 7: can't be invited");
    expect(checkbox(dialog, "Mira · Mira's band")).toBeChecked();
    expect(checkbox(dialog, "Olga · Olga's band")).not.toBeChecked();
    expect(checkbox(dialog, "Pia · Pia's band")).not.toBeChecked(); // the pick replaces what was ticked
  });

  it("isn't offered for a result already played", async () => {
    const user = setupUser();
    renderApp(BASE);
    await user.click(await screen.findByRole("button", { name: "Report a result" }));
    const dialog = await screen.findByRole("dialog", { name: "Report a result" });

    expect(within(dialog).queryByRole("button", { name: "Who plays whom" })).toBeNull();
  });
});
