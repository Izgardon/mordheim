/**
 * Start battle warns of the game's charts not rolled yet (William, 10 Dec 2026: "try and make sure
 * they are rolled by showing a warning when starting the battle without rolling"), and the player
 * may go ahead; no warning once one is rolled or when the campaign has none.
 */
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Button } from "@/components/ui/button";
import { useGameStartCharts } from "@/features/battles/hooks/useGameStartCharts";
import { usePrebattleStart } from "@/features/battles/hooks/usePrebattleStart";
import type { BattleEvent } from "@/features/battles/types/battle-types";
import { prebattleFlags } from "@/features/battles/utils/prebattle-flags";
import { BATTLE_ID, CAMPAIGN_ID, ME, OPPONENT, battleState } from "@/test/battle-fixtures";
import { SEASIDE, WEATHER, fogBy } from "@/test/chart-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import PrebattleStartConfirm from "./PrebattleStartConfirm";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("@/lib/use-media-query", () => ({ useMediaQuery: () => false }));

const CHARTS = `GET /campaigns/${CAMPAIGN_ID}/campaign-charts/`;
const START = `POST /campaigns/${CAMPAIGN_ID}/battles/${BATTLE_ID}/start/`;

const applied = vi.fn();

function Harness({ events, userId = ME.id }: { events: BattleEvent[]; userId?: number }) {
  const state = battleState({
    status: "prebattle",
    me: { status: "ready" },
    opponent: { status: "ready" },
  });
  const ids = { campaignId: CAMPAIGN_ID, battleId: BATTLE_ID, applyBattleResponse: applied };
  const gameStart = useGameStartCharts({
    ...ids,
    events,
    participants: state.participants,
    userId,
  });
  const start = usePrebattleStart(ids);
  const flags = prebattleFlags({
    battleState: state,
    capabilities: null,
    currentParticipant: state.participants.find((entry) => entry.user.id === userId) ?? null,
    userId,
    isOwnSelected: true,
    isUpdatingReady: false,
    isSavingConfig: false,
    isStartingBattle: start.isStarting,
    gameStartWarning: gameStart.warning,
  });
  return (
    <>
      <Button onClick={() => start.setIsOpen(true)}>Open start</Button>
      <PrebattleStartConfirm start={start} flags={flags} />
    </>
  );
}

async function openStart(events: BattleEvent[], userId?: number) {
  const user = setupUser();
  renderWithQueryClient(<Harness events={events} userId={userId} />);
  await waitFor(() => expect(fakeApi.countOf(CHARTS)).toBe(1));
  await user.click(screen.getByRole("button", { name: "Open start" }));
  return user;
}

beforeEach(() => {
  fakeApi.reset();
  applied.mockReset();
  fakeApi.on(CHARTS, [SEASIDE, WEATHER]);
  fakeApi.on(START, { events: [] });
});

describe("starting the battle", () => {
  it("warns of the game's chart not rolled, and goes ahead when asked", async () => {
    const user = await openStart([]);
    expect(
      await screen.findByText("Weather hasn't been rolled. Start anyway?")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Start anyway" }));
    await waitFor(() => expect(fakeApi.countOf(START)).toBe(1));
    await waitFor(() => expect(applied).toHaveBeenCalled());
  });

  it("puts the warning before another player's question", async () => {
    await openStart([], OPPONENT.id);
    expect(
      await screen.findByText(
        "Weather hasn't been rolled. Owner created this battle. Start it anyway?"
      )
    ).toBeInTheDocument();
  });

  it("asks plainly once the chart is rolled, by anyone", async () => {
    await openStart([fogBy(1, OPPONENT.id)]);
    expect(
      await screen.findByText("All participants are ready. Start the battle now?")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start battle" })).toBeInTheDocument();
  });

  it("doesn't warn when the campaign has no game's chart", async () => {
    fakeApi.on(CHARTS, [SEASIDE]);
    await openStart([]);
    expect(
      await screen.findByText("All participants are ready. Start the battle now?")
    ).toBeInTheDocument();
    expect(screen.queryByText(/hasn't been rolled/)).not.toBeInTheDocument();
  });
});
