import { act, renderHook, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppToaster } from "@/components/ui/toaster";
import type {
  BattleInviteNotification,
  BattleResultRequestNotification,
} from "@/features/battles/types/battle-types";
import {
  approveReportedBattleResult,
  declineBattleInvite,
} from "@/features/battles/api/battles-api";
import { queryKeys } from "@/lib/query-keys";
import { clearAllNotifications } from "@/features/notifications/api/notifications-api";
import { AppStoreProvider, useAppStore } from "@/stores/app-store";
import { createQueryWrapper, createTestQueryClient } from "@/test/query-test-utils";
import { clearAllMessage, useNotifications } from "./useNotifications";

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 1, email: "raider@example.com" } } }));

vi.mock("@/features/auth/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/features/notifications/api/notifications-api", () => ({
  clearAllNotifications: vi.fn(),
}));
vi.mock("@/features/battles/api/battles-api", () => ({
  declineBattleInvite: vi.fn(),
  approveReportedBattleResult: vi.fn(),
}));

const invite: BattleInviteNotification = {
  id: "battle-41",
  notificationDbId: 12,
  battleId: 41,
  campaignId: 7,
  title: "Ambush",
  scenario: "",
  battleDate: "",
  createdByUserId: 2,
  createdByLabel: "Mira",
  createdAt: "2026-10-17T10:00:00Z",
};

const queryClient = createTestQueryClient();
const QueryWrapper = createQueryWrapper(queryClient);
const wrapper = ({ children }: PropsWithChildren) => (
  <QueryWrapper>
    <AppStoreProvider>
      <MemoryRouter>
        {children}
        <AppToaster />
      </MemoryRouter>
    </AppStoreProvider>
  </QueryWrapper>
);

const renderNotifications = () =>
  renderHook(() => ({ ...useNotifications(), store: useAppStore() }), { wrapper });

describe("useNotifications", () => {
  beforeEach(() => {
    vi.mocked(declineBattleInvite).mockReset();
    vi.mocked(clearAllNotifications).mockReset();
  });

  it("keeps a battle invite, and reports the failure, when declining it fails", async () => {
    vi.mocked(declineBattleInvite).mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderNotifications();
    act(() => result.current.store.addBattleInviteNotification(invite));

    await act(async () => {
      await expect(result.current.declineBattleInviteNotification(invite)).rejects.toThrow();
    });

    expect(result.current.battleInviteNotifications).toEqual([invite]);
  });

  it("declines the battle through decline/, then removes the invite and its battle session (BUG-45)", async () => {
    vi.mocked(declineBattleInvite).mockResolvedValue({} as never);
    const { result } = renderNotifications();
    act(() => {
      result.current.store.addBattleInviteNotification(invite);
      result.current.store.setCurrentBattleSession({
        battleId: 41,
        campaignId: 7,
        status: "inviting",
      });
    });

    await act(() => result.current.declineBattleInviteNotification(invite));

    expect(declineBattleInvite).toHaveBeenCalledWith(7, 41);
    expect(result.current.battleInviteNotifications).toEqual([]);
    expect(result.current.store.currentBattleSession).toBeNull();
  });

  it("reads the warbands of an approved reported result again: the server skips this browser", async () => {
    const request: BattleResultRequestNotification = {
      id: "battle-result-9",
      notificationDbId: 13,
      battleId: 9,
      campaignId: 7,
      title: "Rolling Fog",
      scenario: "Rolling Fog",
      battleDate: "2026-11-30",
      winnerWarbandIds: [6],
      winnerWarbandNames: ["QA Rats"],
      createdByUserId: 2,
      createdByLabel: "Snikch",
      createdAt: "2026-11-30T10:00:00Z",
    };
    vi.mocked(approveReportedBattleResult).mockResolvedValue({
      participants: [{ warband: { id: 6 } }, { warband: { id: 8 } }],
    } as never);
    for (const id of [6, 8]) {
      queryClient.setQueryData(queryKeys.campaign.warbandSheet(7, id), { id });
    }
    queryClient.setQueryData(queryKeys.campaign.players(7), []);
    const { result } = renderNotifications();
    act(() => result.current.store.addBattleResultRequestNotification(request));

    await act(() => result.current.acceptBattleResultRequestNotification(request));

    for (const key of [
      queryKeys.campaign.warbandSheet(7, 6),
      queryKeys.campaign.warbandSheet(7, 8),
      queryKeys.campaign.players(7),
    ]) {
      expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });

  it("tells the user when clearing notifications fails on the server", async () => {
    vi.mocked(clearAllNotifications).mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderNotifications();

    act(() => result.current.clearNotifications());

    expect(
      await screen.findByText("Can't reach the server right now. Please try again.")
    ).toBeInTheDocument();
  });
});

describe("clearAllMessage (CAMP-TWEAK-10)", () => {
  it("says how many went and how many still need an answer", () => {
    expect(clearAllMessage(2, 1)).toBe("Cleared 2. 1 still needs an answer.");
    expect(clearAllMessage(3, 0)).toBe("Cleared 3.");
    expect(clearAllMessage(0, 2)).toBe("Nothing to clear: 2 still need an answer.");
    expect(clearAllMessage(0, 0)).toBe("Nothing to clear.");
  });
});
