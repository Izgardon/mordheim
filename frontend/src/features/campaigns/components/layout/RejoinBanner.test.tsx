/**
 * The web bar's rejoin banner (William: "a permanent banner at the top prompting to rejoin"; on a
 * phone the bottom nav's Battle glows instead): where you stand and the battle, one button there,
 * its label following where you stand; with several battles, the one that needs you most and "+N
 * more" to the Battles page. Nothing to dismiss.
 */
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { BattleViewer } from "@/features/battles/types/battle-types";
import { yourOpenBattles } from "@/features/battles/utils/open-battles";
import { battleState } from "@/test/battle-fixtures";

import RejoinBanner from "./RejoinBanner";

const open = (id: number, viewer: BattleViewer, scenario = "Street Fight") => {
  const state = battleState({ id, number: 6, scenario });
  state.viewer = viewer;
  return state;
};

function renderBanner(states: ReturnType<typeof open>[]) {
  return render(
    <MemoryRouter>
      <RejoinBanner campaignId={1} battles={yourOpenBattles(states)} />
    </MemoryRouter>
  );
}

describe("RejoinBanner", () => {
  it("says where you are, with one way back and nothing to dismiss", () => {
    renderBanner([open(40, { participant_status: "in_battle", unfinished: true, page: "active" })]);

    const banner = screen.getByRole("status", { name: "Your battle" });
    expect(banner).toHaveTextContent("In battle");
    expect(banner).toHaveTextContent("Street Fight, Battle 6");
    // where you are and the battle wear the ember's attention trim (William, 6 Dec 2026)
    expect(banner.querySelector('[data-attention="notice"]')).toHaveTextContent("In battle");
    expect(within(banner).getAllByRole("link")).toHaveLength(1);
    expect(within(banner).getByRole("link", { name: "Rejoin" })).toHaveAttribute(
      "href",
      "/campaigns/1/battles/40/active"
    );
    expect(screen.queryByRole("button", { name: /dismiss|close/i })).toBeNull();
  });

  it.each([
    ["finished_battle", "postbattle", "To the post battle", "Post battle"],
    ["ready", "prebattle", "Open pre-battle", "Before the battle"],
    ["invited", "prebattle", "Answer the invitation", "Invited to a battle"],
  ] as const)("a %s player on %s reads %s", (status, page, action, lead) => {
    renderBanner([open(40, { participant_status: status, unfinished: true, page })]);

    expect(screen.getByRole("status", { name: "Your battle" })).toHaveTextContent(lead);
    expect(screen.getByRole("link", { name: action })).toHaveAttribute(
      "href",
      `/campaigns/1/battles/40/${page}`
    );
  });

  it("shows the battle that needs you most, and the rest as +N more", () => {
    renderBanner([
      open(42, { participant_status: "invited", unfinished: true, page: "prebattle" }, "Ambush"),
      open(41, { participant_status: "accepted", unfinished: true, page: "prebattle" }, "Raid"),
      open(40, { participant_status: "finished_battle", unfinished: true, page: "postbattle" }),
    ]);

    const banner = screen.getByRole("status", { name: "Your battle" });
    expect(banner).toHaveTextContent("Street Fight, Battle 6");
    expect(within(banner).getByRole("link", { name: "To the post battle" })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: "+2 more" })).toHaveAttribute(
      "href",
      "/campaigns/1/battles"
    );
  });

  it("shows nothing with no unfinished battle", () => {
    renderBanner([
      open(40, { participant_status: "confirmed_postbattle", unfinished: false, page: null }),
    ]);

    expect(screen.queryByRole("status")).toBeNull();
  });
});
