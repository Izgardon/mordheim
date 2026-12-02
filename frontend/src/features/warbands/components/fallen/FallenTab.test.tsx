/**
 * The warband page's Fallen tab (William, 2 Dec 2026, the Hall of the Fallen): its dead, newest
 * first as the server sends them, each opening his memorial in place with the server's words.
 */
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { FallenUnit } from "../../types/fallen-types";
import FallenTab from "./FallenTab";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const ALDRIC: FallenUnit = {
  key: "hero:1",
  kind: "hero",
  id: 1,
  name: "Aldric",
  type: "Captain",
  group: null,
  xp: 24.5,
  died_at: "2026-11-30T20:00:00+00:00",
  death: "Slain by Grukk (Ogre) of The Green Tide at Battle 7, Skirmish.",
  battle: { id: 31, number: 7, scenario: "Skirmish" },
  battles_fought: 7,
  taken_out: 4,
  killed: ["Snikkit", "A Youngblood"],
  advances: ["+1 Strength", "New skill: Step Aside"],
  injuries: ["Smashed Leg"],
};
const HANS: FallenUnit = {
  ...ALDRIC,
  key: "henchman:4",
  kind: "henchman",
  id: 4,
  name: "Hans",
  type: "Warrior",
  group: { id: 3, name: "Black Knives" },
  died_at: null,
  death: "Died.",
  battle: null,
  taken_out: 0,
  killed: [],
  advances: ["+1 Weapon Skill"],
  injuries: [],
};

const show = () => renderWithQueryClient(<FallenTab campaignId={7} warbandId={9} />);

describe("the warband's Fallen tab", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /warbands/9/fallen/", { fallen: [ALDRIC, HANS] });
  });

  it("lists the dead in the server's order, each with what he was and how he died", async () => {
    show();

    const rows = within(await screen.findByRole("list", { name: "The fallen" })).getAllByRole(
      "listitem"
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Aldric");
    expect(rows[0]).toHaveTextContent("Captain · Slain by Grukk (Ogre) of The Green Tide");
    expect(rows[1]).toHaveTextContent("Warrior, Black Knives · Died.");
  });

  it("opens a memorial with his deeds, kills, advances and injuries", async () => {
    const user = setupUser();
    show();

    await user.click(await screen.findByRole("button", { name: /Aldric/ }));

    expect(screen.getByText("Battles fought").nextSibling).toHaveTextContent("7");
    expect(screen.getByText("Out of actions").nextSibling).toHaveTextContent("4");
    expect(screen.getByText("XP").nextSibling).toHaveTextContent("24½");
    expect(screen.getByText("Died").nextSibling).toHaveTextContent("30/11/26");
    expect(screen.getByRole("region", { name: "Kills" })).toHaveTextContent("SnikkitA Youngblood");
    expect(screen.getByRole("region", { name: "Advances" })).toHaveTextContent(
      "+1 StrengthNew skill: Step Aside"
    );
    expect(screen.getByRole("region", { name: "Injuries" })).toHaveTextContent("Smashed Leg");
  });

  it("names a henchman's advances as his group's and says when he killed none", async () => {
    const user = setupUser();
    show();

    await user.click(await screen.findByRole("button", { name: /Hans/ }));

    expect(screen.getByRole("region", { name: "Advances (Black Knives)" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Kills" })).toHaveTextContent("None");
    expect(screen.queryByRole("region", { name: "Injuries" })).toBeNull();
    expect(screen.queryByText("Died")).toBeNull();
  });

  it("says when none have fallen", async () => {
    fakeApi.on("GET /warbands/9/fallen/", { fallen: [] });
    show();

    expect(await screen.findByText("None have fallen.")).toBeInTheDocument();
  });
});
