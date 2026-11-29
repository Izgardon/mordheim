/**
 * A unit's Out of actions (William, 29 Nov 2026: "on the popup only list names of people they
 * have killed, have an initial simple line of 'this char has taken X units out of action' followed
 * by their kill list").
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";
import { makeHero } from "@/test/warband-fixtures";

import UnitOutOfActions from "./UnitOutOfActions";
import type { RosterUnit } from "./unit-view";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const abbess = (takenOut: number): RosterUnit => ({
  kind: "hero",
  unit: makeHero({ id: 4, name: "Abbess", taken_out: takenOut }),
});

const open = async (entry: RosterUnit) => {
  const user = setupUser();
  renderWithQueryClient(<UnitOutOfActions campaignId={1} warbandId={9} entry={entry} />);
  await user.click(screen.getByRole("button", { name: /^Out of actions \d/ }));
  return screen.findByRole("dialog", { name: "Out of actions of Abbess" });
};

describe("UnitOutOfActions", () => {
  beforeEach(() => fakeApi.reset());

  it("opens on the line, then the names of those killed and nothing else", async () => {
    fakeApi.on("GET /warbands/9/heroes/4/kill-history/", {
      taken_out: 3,
      killed: [
        { id: 1, name: "Rat", henchman_id: null },
        { id: 2, name: "A Youngblood", henchman_id: null },
      ],
    });
    const dialog = await open(abbess(3));

    expect(within(dialog).getByText("Abbess has taken 3 units out of action")).toBeInTheDocument();
    const list = await within(dialog).findByRole("list", { name: "Killed by Abbess" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Rat", "A Youngblood"]);
  });

  it("is just the line when none of them died", async () => {
    fakeApi.on("GET /warbands/9/heroes/4/kill-history/", { taken_out: 1, killed: [] });
    const dialog = await open(abbess(1));

    expect(within(dialog).getByText("Abbess has taken 1 unit out of action")).toBeInTheDocument();
    expect(within(dialog).queryByRole("list")).toBeNull();
  });

  it("shows no badge until he has taken one out of action", () => {
    renderWithQueryClient(<UnitOutOfActions campaignId={1} warbandId={9} entry={abbess(0)} />);

    expect(screen.queryByRole("button", { name: /^Out of actions/ })).toBeNull();
  });
});
