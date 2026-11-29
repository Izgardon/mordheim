/**
 * The warband page's Battles tab (William, 29 Nov 2026: "a new Battles tab in warband page that
 * just show your battles, ... your own battle notes/unit notes from battles can live here"): every
 * battle, newest first, with its result; whoever may edit the warband opens one to its notes, and
 * anyone else goes to its record on the All battles page.
 */
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { WarbandBattleNotes, WarbandRecordBattle } from "../../types/warband-types";
import BattlesTab from "./BattlesTab";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const BRIDGE: WarbandRecordBattle = {
  id: 31,
  number: 6,
  scenario: "Street Fight",
  date: "2026-11-20T20:00:00+00:00",
  result: "won",
  opponents: [
    { id: 2, name: "Rats", won: false },
    { id: 3, name: "Beasts", won: false },
  ],
};
const OLDER: WarbandRecordBattle = {
  ...BRIDGE,
  id: 30,
  number: 5,
  scenario: "Skirmish",
  result: "lost",
  opponents: [{ id: 2, name: "Rats", won: true }],
};
const NOTES: WarbandBattleNotes = {
  ...BRIDGE,
  battle_notes: "Watch the flank",
  unit_notes: [
    { key: "hero:1", name: "Aldric", notes: "Wounded twice" },
    { key: "henchman:4", name: "Black Knives", notes: "Held the bridge" },
  ],
};

const show = () =>
  renderWithQueryClient(
    <MemoryRouter>
      <BattlesTab campaignId={7} warbandId={9} />
    </MemoryRouter>
  );

describe("the warband's Battles tab", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /warbands/9/battles/", { battles: [BRIDGE, OLDER], can_read_notes: true });
    fakeApi.on("GET /warbands/9/battles/31/", NOTES);
  });

  it("lists each battle with its number, scenario, opponents, date and result", async () => {
    show();

    const rows = within(await screen.findByRole("list", { name: "Battles" })).getAllByRole(
      "listitem"
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Battle 6 · Street Fight");
    expect(rows[0]).toHaveTextContent("Against Rats and Beasts");
    expect(rows[0]).toHaveTextContent("Won");
    expect(rows[1]).toHaveTextContent("Battle 5 · Skirmish");
    expect(rows[1]).toHaveTextContent("Lost");
    expect(fakeApi.countOf("GET /warbands/9/battles/31/")).toBe(0);
  });

  it("opens a battle to your battle notes and its unit notes, and the whole battle", async () => {
    const user = setupUser();
    show();

    await user.click(await screen.findByRole("button", { name: /Battle 6/ }));

    expect(await screen.findByRole("region", { name: "Your battle notes" })).toHaveTextContent(
      "Watch the flank"
    );
    const units = screen.getByRole("region", { name: "Unit notes" });
    expect(units).toHaveTextContent("Aldric: Wounded twice");
    expect(units).toHaveTextContent("Black Knives: Held the bridge");
    expect(screen.getByRole("link", { name: "The whole battle" })).toHaveAttribute(
      "href",
      "/campaigns/7/battles?battle=31"
    );
    expect(screen.getByRole("button", { name: /Battle 6/ })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
  });

  it("says so when nothing was written, and shows no battle notes that aren't yours", async () => {
    fakeApi.on("GET /warbands/9/battles/31/", { ...NOTES, battle_notes: null, unit_notes: [] });
    const user = setupUser();
    show();

    await user.click(await screen.findByRole("button", { name: /Battle 6/ }));

    expect(await screen.findByText("No notes written in this battle.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your battle notes" })).toBeNull();
  });

  it("sends a reader who may not read its notes to the battle's record, asking for none", async () => {
    fakeApi.on("GET /warbands/9/battles/", { battles: [BRIDGE], can_read_notes: false });
    show();

    const row = await screen.findByRole("link", { name: /Battle 6/ });
    expect(row).toHaveAttribute("href", "/campaigns/7/battles?battle=31");
    expect(screen.queryByRole("button", { name: /Battle 6/ })).toBeNull();
    expect(fakeApi.countOf("GET /warbands/9/battles/31/")).toBe(0);
  });

  it("says when it has fought none", async () => {
    fakeApi.on("GET /warbands/9/battles/", { battles: [], can_read_notes: true });
    show();

    expect(await screen.findByText("No battles fought yet.")).toBeInTheDocument();
  });
});
