/**
 * The game's own charts in the pre-battle (William, 10 Dec 2026: "can we move start of the game
 * rolls like weather into the pre battle"), behind a bar as Random happenings is (William, 14 Dec
 * 2026: "they should be in a tab just like random happenings are"): rolled with the app's dice or typed from the table,
 * posted to `chart-rolls/`, and the latest roll on each, by anyone in the battle, shown with the
 * result it lands on.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useGameStartCharts } from "@/features/battles/hooks/useGameStartCharts";
import type { BattleEvent } from "@/features/battles/types/battle-types";
import { showRoll } from "@/lib/dice-3d";
import { BATTLE_ID, CAMPAIGN_ID, ME, OPPONENT, battleState } from "@/test/battle-fixtures";
import { SEASIDE, WEATHER, fogBy } from "@/test/chart-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import PrebattleGameStart from "./PrebattleGameStart";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const CHARTS = `GET /campaigns/${CAMPAIGN_ID}/campaign-charts/`;
const ROLLS = `POST /campaigns/${CAMPAIGN_ID}/battles/${BATTLE_ID}/chart-rolls/`;

const applied = vi.fn();
const { participants } = battleState({ status: "prebattle" });

function Harness({ events, canAct = true }: { events: BattleEvent[]; canAct?: boolean }) {
  const charts = useGameStartCharts({
    campaignId: CAMPAIGN_ID,
    battleId: BATTLE_ID,
    events,
    participants,
    userId: ME.id,
    applyBattleResponse: applied,
  });
  return <PrebattleGameStart charts={charts} canAct={canAct} />;
}

const BAR = { name: /^Start of the game/ };

/** Opens the bar's sheet and answers the chart's card in it. */
async function openWeather(user: ReturnType<typeof setupUser>) {
  await user.click(await screen.findByRole("button", BAR));
  return screen.findByRole("article", { name: "Weather" });
}

beforeEach(() => {
  fakeApi.reset();
  applied.mockReset();
  vi.mocked(showRoll).mockClear();
  fakeApi.on(CHARTS, [SEASIDE, WEATHER]);
  fakeApi.on(ROLLS, { events: [] });
});

describe("the game's charts in the pre-battle", () => {
  it("is a bar while the campaign has the game's charts, and nothing without one", async () => {
    const user = setupUser();
    const { unmount } = renderWithQueryClient(<Harness events={[]} />);
    const bar = await screen.findByRole("button", BAR);
    expect(bar).toHaveTextContent("Roll Weather");
    expect(bar).toHaveAttribute("data-attention", "happenings");
    await openWeather(user);
    expect(screen.queryByRole("article", { name: "Seaside Situations" })).not.toBeInTheDocument();
    unmount();

    fakeApi.on(CHARTS, [SEASIDE]);
    renderWithQueryClient(<Harness events={[]} />);
    await waitFor(() => expect(fakeApi.countOf(CHARTS)).toBe(2));
    expect(screen.queryByRole("button", BAR)).not.toBeInTheDocument();
  });

  it("says what the roll landed on once one is in, with no trim", async () => {
    renderWithQueryClient(<Harness events={[fogBy(1, OPPONENT.id)]} />);
    const bar = await screen.findByRole("button", BAR);
    await waitFor(() => expect(bar).toHaveTextContent("Fog"));
    expect(bar).not.toHaveAttribute("data-attention");
  });

  it("rolls the chart's dice, throws them and posts them", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[]} />);
    const card = await openWeather(user);
    await user.click(within(card).getByRole("button", { name: "Roll 2D6" }));

    await waitFor(() => expect(applied).toHaveBeenCalled());
    const body = fakeApi.bodyOf(ROLLS) as { chart_id: number; faces: number[] };
    expect(body.chart_id).toBe(4);
    expect(body.faces).toHaveLength(2);
    expect(showRoll).toHaveBeenCalledWith({ dice: "2D6", values: body.faces });
  });

  it("takes the faces rolled at the table", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[]} />);
    await openWeather(user);

    await user.type(screen.getByRole("textbox", { name: "First D6 rolled" }), "2");
    await user.type(screen.getByRole("textbox", { name: "Second D6 rolled" }), "3");

    await waitFor(() => expect(fakeApi.bodyOf(ROLLS)).toEqual({ chart_id: 4, faces: [2, 3] }));
  });

  it("shows another player's roll with its result in full, thrown as it arrives", async () => {
    const user = setupUser();
    const { rerender } = renderWithQueryClient(<Harness events={[]} />);
    const card = await openWeather(user);

    rerender(<Harness events={[fogBy(1, OPPONENT.id)]} />);
    expect(await within(card).findByText(/Player rolled/)).toBeInTheDocument();
    expect(card).toHaveTextContent("Player rolled 5: Fog");
    expect(card).toHaveTextContent("No model may see further than 8 inches.");
    expect(showRoll).toHaveBeenCalledWith({ dice: "2D6", values: [2, 3], colour: null });
  });

  it("offers no roll to someone who has left, while still showing the result", async () => {
    const user = setupUser();
    renderWithQueryClient(<Harness events={[fogBy(1, ME.id)]} canAct={false} />);
    const card = await openWeather(user);
    expect(card).toHaveTextContent("You rolled 5: Fog");
    expect(within(card).queryByRole("button", { name: "Roll 2D6" })).not.toBeInTheDocument();
  });
});
