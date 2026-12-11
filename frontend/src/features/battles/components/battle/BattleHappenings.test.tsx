/**
 * Random happenings in battle (William, 2 Dec 2026): the campaign's charts rolled each turn (the
 * game's own are the pre-battle's, William, 10 Dec 2026), rolled with the app's dice or typed from
 * the table, the server's result shown in full and the roll posted to every player's feed.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHappenings } from "@/features/battles/hooks/useHappenings";
import type { BattleEvent, BattleParticipant } from "@/features/battles/types/battle-types";
import { showRoll } from "@/lib/dice-3d";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import BattleHappenings from "./BattleHappenings";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => true }));

const SEASIDE = {
  id: 7,
  campaign_id: 3,
  title: "Seaside Situations",
  description: "At the start of each player's turn he rolls a D6; on a 1 he rolls a D66.",
  dice: "D66",
  note: "",
  umbrella: "",
  battle_roll: "each_turn",
  order: 0,
  rows: [
    { id: 70, result: "11-15", name: "What is that!?", text: "Roll on the monster table." },
    { id: 71, result: "35", name: "Rats", text: "A swarm pours out of the sewers." },
  ],
};
const BOOTY = { ...SEASIDE, id: 8, title: "Booty", battle_roll: "", rows: [] };
const WEATHER = { ...SEASIDE, id: 9, title: "Weather", dice: "2D6", battle_roll: "game_start" };
const PARTICIPANTS = [
  { user: { id: 1, label: "Anna" } },
  { user: { id: 2, label: "Bert" } },
] as unknown as BattleParticipant[];

const rats = (id: number, actor: number): BattleEvent =>
  ({
    id,
    type: "chart_rolled",
    actor_user_id: actor,
    created_at: "2026-12-02T10:00:00Z",
    payload_json: {
      chart_id: 7,
      title: "Seaside Situations",
      when: "each_turn",
      dice: "D66",
      faces: [3, 5],
      total: 35,
      round: 2,
      row: { id: 71, result: "35", name: "Rats" },
    },
  }) as unknown as BattleEvent;

const applied = vi.fn();

function Harness({ events, canAct = true }: { events: BattleEvent[]; canAct?: boolean }) {
  const happenings = useHappenings({
    campaignId: 3,
    battleId: 5,
    events,
    participants: PARTICIPANTS,
    round: 2,
    userId: 1,
    applyBattleResponse: applied,
  });
  return <BattleHappenings happenings={happenings} round={2} canAct={canAct} />;
}

beforeEach(() => {
  fakeApi.reset();
  applied.mockReset();
  vi.mocked(showRoll).mockClear();
  fakeApi.on("GET /campaigns/3/campaign-charts/", [WEATHER, SEASIDE, BOOTY]);
  fakeApi.on("POST /campaigns/3/battles/5/chart-rolls/", { events: [] });
});

describe("random happenings", () => {
  it("shows nothing for a campaign with no chart rolled each turn, the game's being the pre-battle's", async () => {
    fakeApi.on("GET /campaigns/3/campaign-charts/", [BOOTY, WEATHER]);
    renderWithQueryClient(<Harness events={[]} />);
    await waitFor(() => expect(fakeApi.countOf("GET /campaigns/3/campaign-charts/")).toBe(1));
    expect(screen.queryByRole("button", { name: /Random happenings/ })).not.toBeInTheDocument();
  });

  it("asks for this round's roll, rolls the chart's dice and posts them", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[]} />);

    const bar = await screen.findByRole("button", { name: /Random happenings.*Roll for round 2/ });
    // a roll due wears the ember's attention trim (William, 6 Dec 2026)
    expect(bar).toHaveAttribute("data-attention", "happenings");
    await user.click(bar);
    const card = screen.getByRole("article", { name: "Seaside Situations" });
    expect(screen.queryByRole("article", { name: "Booty" })).not.toBeInTheDocument();
    // the game's own charts are rolled in the pre-battle (William, 10 Dec 2026)
    expect(screen.queryByRole("article", { name: "Weather" })).not.toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Roll D66" }));

    await waitFor(() => expect(applied).toHaveBeenCalled());
    const body = fakeApi.bodyOf("POST /campaigns/3/battles/5/chart-rolls/") as {
      chart_id: number;
      faces: number[];
    };
    expect(body.chart_id).toBe(7);
    expect(body.faces).toHaveLength(2);
    expect(showRoll).toHaveBeenCalledWith({ dice: "D66", values: body.faces });
  });

  it("takes the faces rolled at the table", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[]} />);
    await user.click(await screen.findByRole("button", { name: /Random happenings/ }));

    await user.type(screen.getByRole("textbox", { name: "First D6 rolled" }), "3");
    await user.type(screen.getByRole("textbox", { name: "Second D6 rolled" }), "5");

    await waitFor(() =>
      expect(fakeApi.bodyOf("POST /campaigns/3/battles/5/chart-rolls/")).toEqual({
        chart_id: 7,
        faces: [3, 5],
      })
    );
  });

  it("shows each roll this round with its result in full, and throws another player's as it comes", async () => {
    const user = setupUser();
    const { rerender } = renderWithQueryClient(<Harness events={[rats(1, 1)]} />);
    const bar = await screen.findByRole("button", { name: /Random happenings.*Rats/ });
    expect(bar).not.toHaveAttribute("data-attention");
    await user.click(bar);

    const card = screen.getByRole("article", { name: "Seaside Situations" });
    expect(card).toHaveTextContent("You rolled 35: Rats");
    expect(card).toHaveTextContent("A swarm pours out of the sewers.");
    expect(showRoll).not.toHaveBeenCalled(); // what was there on opening stays put

    rerender(<Harness events={[rats(1, 1), rats(2, 2)]} />);
    expect(await within(card).findByText(/Bert rolled/)).toBeInTheDocument();
    expect(showRoll).toHaveBeenCalledWith({ dice: "D66", values: [3, 5], colour: null });
  });

  it("offers no roll to someone who isn't fighting", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[]} canAct={false} />);
    await user.click(await screen.findByRole("button", { name: /Random happenings/ }));
    expect(screen.queryByRole("button", { name: "Roll D66" })).not.toBeInTheDocument();
  });
});
