import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { toParticipantRosters } from "@/features/battles/api/battle-queries";
import { battleRosters, ME, myParticipant } from "@/test/battle-fixtures";
import { setupUser } from "@/test/user-event";

import { battleSections, type BattleGroupView } from "./battle-units";
import GroupCard from "./GroupCard";
import { StrikeFalling } from "./strikes/strike-context";

function renderGroup(information: Parameters<typeof myParticipant>[0] = {}) {
  const participant = myParticipant(information);
  const [entry] = battleSections(participant, toParticipantRosters(battleRosters())[ME.id]).groups;
  const onWounds = vi.fn();
  const onNote = vi.fn();
  render(
    <GroupCard
      entry={entry}
      onOpen={vi.fn()}
      actions={{
        canAct: true,
        savingKeys: {},
        onKill: vi.fn(),
        onCycle: vi.fn(),
        onWounds,
        onNote,
      }}
    />
  );
  return { onWounds, onNote };
}

describe("GroupCard", () => {
  it("gives each henchman wound buttons, as a hero has", async () => {
    const user = setupUser();
    const { onWounds } = renderGroup();

    expect(screen.getByRole("group", { name: "Wounds for Youngblood A" })).toHaveTextContent(
      "W 1/1"
    );
    expect(screen.getByRole("button", { name: "Youngblood A heals a wound" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Youngblood A loses a wound" }));

    expect(onWounds).toHaveBeenCalledWith("henchman:2", -1);
  });

  it("shows the shared wounds and offers none to a model out of action", () => {
    renderGroup({ unit_information_json: { "henchman:2": { current_wounds: 0 } } });
    expect(screen.getByRole("group", { name: "Wounds for Youngblood A" })).toHaveTextContent(
      "W 0/1"
    );

    renderGroup({ unit_information_json: { "henchman:2": { out_of_action: true } } });
    const [, out] = screen.getAllByRole("button", { name: "Youngblood A loses a wound" });
    expect(out).toBeDisabled();
  });
});

describe("GroupCard without actions", () => {
  it("shows another warband's group whole, with its wounds as text and no control", () => {
    const participant = myParticipant();
    const [entry] = battleSections(
      participant,
      toParticipantRosters(battleRosters())[ME.id]
    ).groups;
    render(<GroupCard entry={entry} onOpen={vi.fn()} />);

    expect(screen.getByRole("article", { name: "Youngbloods" })).toBeInTheDocument();
    expect(screen.getByText("Youngblood A")).toBeInTheDocument();
    expect(screen.getByText("W 1/1")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Wounds for Youngblood A" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Kill/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Tap for the next/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Gear/ })).toBeInTheDocument();
  });
});

describe("GroupCard notes", () => {
  it("opens the group's battle note from its small button and shows its first line", async () => {
    const user = setupUser();
    const { onNote } = renderGroup({
      unit_information_json: { "henchman:2": { notes: "Carrying the shard" } },
    });

    expect(screen.getByText("Carrying the shard")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Note for Youngblood A: Carrying the shard" })
    );

    expect(onNote).toHaveBeenCalledWith("henchman:2");
  });
});

describe("a henchman's tile as he goes out of action (William, 10 Dec 2026: crack first, then go)", () => {
  const marks = { key: (key: string) => `w1:${key}`, of: () => null, dismiss: vi.fn() };
  const group = (
    information: Parameters<typeof myParticipant>[0],
    tapped = false
  ): BattleGroupView => {
    const [entry] = battleSections(
      myParticipant(information),
      toParticipantRosters(battleRosters())[ME.id]
    ).groups;
    return {
      ...entry,
      members: entry.members.map((member) =>
        tapped && member.unit.key === "henchman:2"
          ? { ...member, status: "out_of_action", tapped: true }
          : member
      ),
    };
  };
  const card = (entry: BattleGroupView, falling: string[]) => (
    <StrikeFalling.Provider value={new Set(falling)}>
      <GroupCard entry={entry} onOpen={vi.fn()} roundMarks={marks} />
    </StrikeFalling.Provider>
  );
  const tile = () => document.querySelector<HTMLElement>("[data-strike-card='w1:henchman:2']");

  it("keeps his standing look while another player's kill of him plays, then turns out of action", () => {
    const { rerender } = render(card(group({}), []));
    expect(tile()).toHaveTextContent("Standing");
    const out = group({ unit_information_json: { "henchman:2": { out_of_action: true } } });
    rerender(card(out, ["w1:henchman:2"]));
    expect(tile()).toHaveTextContent("Standing");
    expect(tile()?.className).not.toMatch(/danger/);
    rerender(card(out, []));
    expect(tile()).toHaveTextContent("Out of action");
    expect(tile()?.className).toMatch(/danger/);
  });

  it("reads out of action at once when tapped to, still in its look before, through the strike", () => {
    const { rerender } = render(card(group({}), []));
    rerender(card(group({}, true), []));
    expect(tile()).toHaveTextContent("Out of action");
    expect(tile()?.className).not.toMatch(/danger/);
    const out = group({ unit_information_json: { "henchman:2": { out_of_action: true } } });
    rerender(card(out, ["w1:henchman:2"]));
    expect(tile()).toHaveTextContent("Out of action");
    expect(tile()?.className).not.toMatch(/danger/);
  });
});
