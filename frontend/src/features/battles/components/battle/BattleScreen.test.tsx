/**
 * Where the side strip sits (William, 11 Dec 2026: "on mobile, can we not make the warband selector
 * in a battle fixed to the top"): on a phone it is the first thing in the scrolling column, marked
 * for a strike to peek it back in; the web keeps it held at the top of the page (`StickyStrip`).
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { BattleScreen as Screen } from "@/features/battles/hooks/useBattleScreen";

import BattleScreen from "./BattleScreen";

vi.mock("react-router-dom", async (actual) => ({
  ...(await actual<typeof import("react-router-dom")>()),
  useOutletContext: () => ({ campaign: { name: "The Shattered Crown", capabilities: {} } }),
}));

const { nothing } = vi.hoisted(() => ({ nothing: () => null }));
vi.mock("@/components/offline/OfflineBar", () => ({ default: nothing }));
vi.mock("@/components/ui/confirm-dialog", () => ({ ConfirmDialog: nothing }));
vi.mock("@/features/battles/components/shared/BattleNotesSheet", () => ({ default: nothing }));
vi.mock("./SideStrip", () => ({ default: () => <div role="tablist" aria-label="Sides" /> }));
vi.mock("./BattleFeed", () => ({ default: nothing }));
vi.mock("./BattleHappenings", () => ({ default: nothing }));
vi.mock("./BattleTools", () => ({ default: nothing }));
vi.mock("./BattleMenuSheet", () => ({ default: nothing }));
vi.mock("./BattleRulesSheet", () => ({ default: nothing }));
vi.mock("./CombatSheet", () => ({ default: nothing }));
vi.mock("./FinishSheets", () => ({ EndFightSheet: nothing, FinishSheet: nothing }));
vi.mock("./GearSheet", () => ({ default: nothing }));
vi.mock("./KillSheet", () => ({ default: nothing }));
vi.mock("./RoundSheet", () => ({ default: nothing }));
vi.mock("./UnitNoteSheet", () => ({ default: nothing }));
vi.mock("./AddNeutralGroupSheet", () => ({ default: nothing }));
vi.mock("./AddUnitSheet", () => ({ default: nothing }));
vi.mock("./UnitSheets", () => ({ EditStatsSheet: nothing }));

const battleScreen = {
  battle: {
    campaignId: 2,
    battleId: 12,
    rosters: {},
    battleState: { participants: [], battle: { status: "active", scenario: "Skirmish" } },
  },
  me: null,
  round: 1,
  sides: [],
  sections: null,
  feed: [],
  canAct: false,
  config: { savingUnitKeys: [] },
  items: {},
  neutralGroups: [],
  happenings: [],
  roundMarks: { warband: () => undefined, creatures: undefined },
  finishing: {},
  creatorCancel: {},
} as unknown as Screen;

const strip = () => screen.getByRole("tablist", { name: "Sides" });

describe("BattleScreen's side strip", () => {
  it("is the first thing in the scrolling column on a phone, marked for a strike to peek in", () => {
    render(<BattleScreen screen={battleScreen} isMobile />);
    const holder = strip().parentElement;
    expect(holder).toHaveAttribute("data-strike-strip");
    expect(holder).toHaveClass("data-[strip-peek]:sticky");
    const column = holder?.parentElement;
    expect(column).toHaveClass("overflow-y-auto");
    expect(column?.firstElementChild).toBe(holder);
  });

  it("stays held at the top of the page on the web, never peeked", () => {
    render(<BattleScreen screen={battleScreen} isMobile={false} />);
    const holder = strip().parentElement;
    expect(holder).toHaveClass("sticky");
    expect(document.querySelector("[data-strike-strip]")).toBeNull();
  });
});
