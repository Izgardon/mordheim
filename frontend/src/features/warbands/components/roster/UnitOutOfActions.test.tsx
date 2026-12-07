/**
 * A unit's Kills card (William, 30 Nov 2026: "it can still be a Kills card just with an out of
 * actions count 'Units taken out of action: X' and then a titled kill list").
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
  await user.click(screen.getByRole("button", { name: /^Kills: \d/ }));
  return screen.findByRole("dialog", { name: "Battle record of Abbess" });
};

describe("UnitOutOfActions", () => {
  beforeEach(() => fakeApi.reset());

  it("opens on the count, then the titled list of those killed", async () => {
    fakeApi.on("GET /warbands/9/heroes/4/kill-history/", {
      taken_out: 3,
      killed: [
        { id: 1, name: "Rat", henchman_id: null },
        { id: 2, name: "A Youngblood", henchman_id: null },
      ],
    });
    const dialog = await open(abbess(3));

    expect(within(dialog).getByText("Units taken out of action: 3")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Kills" })).toBeInTheDocument();
    const list = await within(dialog).findByRole("list", { name: "Killed by Abbess" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Rat", "A Youngblood"]);
  });

  it("heads Battle record over his name, so Kills is said once", async () => {
    fakeApi.on("GET /warbands/9/heroes/4/kill-history/", { taken_out: 1, killed: [] });
    const dialog = await open(abbess(1));

    expect(within(dialog).getByText("Battle record")).toBeInTheDocument();
    expect(within(dialog).getByText("Abbess")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Kills")).toHaveLength(1);
  });

  it("says None under Kills when none of them died", async () => {
    fakeApi.on("GET /warbands/9/heroes/4/kill-history/", { taken_out: 1, killed: [] });
    const dialog = await open(abbess(1));

    expect(within(dialog).getByText("Units taken out of action: 1")).toBeInTheDocument();
    expect(await within(dialog).findByText("None")).toBeInTheDocument();
    expect(within(dialog).queryByRole("list")).toBeNull();
  });

  it("shows no badge until he has taken one out of action", () => {
    renderWithQueryClient(<UnitOutOfActions campaignId={1} warbandId={9} entry={abbess(0)} />);

    expect(screen.queryByRole("button", { name: /^Kills/ })).toBeNull();
  });
});
