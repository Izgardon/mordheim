/**
 * The battle's cards sit under a heading per unit type (William, 12 Nov 2026: "by unit type"),
 * your own side and another warband's alike; a type nobody brought has no heading. A model whose
 * status has just changed wears a brief mark (item 10).
 */
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toParticipantRosters } from "@/features/battles/api/battle-queries";
import type { BattleUnitInformationEntry } from "@/features/battles/types/battle-types";
import {
  battleRosters,
  ME,
  myParticipant,
  OPPONENT,
  opponentParticipant,
} from "@/test/battle-fixtures";

import { sectionsShowing } from "@/features/battles/hooks/useBufferedStatus";

import { battleSections } from "./battle-units";
import { STATUS_MARK_MS } from "./use-recent-status";
import WarbandUnits, { type WarbandUnitActions } from "./WarbandUnits";
import { setupUser } from "@/test/user-event";

const headings = () => screen.getAllByRole("heading", { level: 2 }).map((node) => node.textContent);

const sectionsOf = (
  mine: boolean,
  information: Record<string, Partial<BattleUnitInformationEntry>> = {}
) => {
  const rosters = toParticipantRosters(battleRosters());
  return mine
    ? battleSections(myParticipant({ unit_information_json: information }), rosters[ME.id])
    : battleSections(
        opponentParticipant({ unit_information_json: information }),
        rosters[OPPONENT.id]
      );
};

const marks = (name: string) =>
  screen.getByRole("article", { name }).querySelectorAll(".status-flash").length;

afterEach(() => vi.useRealTimers());

const actions = (): WarbandUnitActions => ({
  canAct: true,
  savingKeys: {},
  onKill: vi.fn(),
  onStatus: vi.fn(),
  onWounds: vi.fn(),
  onDismount: vi.fn(),
  onNote: vi.fn(),
  onAdd: vi.fn(),
});

describe("WarbandUnits", () => {
  it("heads each section of your own side, in the cards' order", () => {
    render(
      <WarbandUnits
        sections={sectionsOf(true)}
        isMobile={false}
        onOpen={vi.fn()}
        actions={{
          canAct: true,
          savingKeys: {},
          onKill: vi.fn(),
          onStatus: vi.fn(),
          onWounds: vi.fn(),
          onDismount: vi.fn(),
          onNote: vi.fn(),
          onAdd: vi.fn(),
        }}
      />
    );

    // no animals and no temporary units in the fixture: those headings stay away
    expect(headings()).toEqual(["Heroes", "Henchmen", "Hired swords"]);
    // what the phone's Jump button steps through
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((node) => node.dataset.jumpSection)
    ).toEqual(["hero", "henchman", "hireling"]);
    expect(screen.getByRole("article", { name: "Captain Wolf" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Youngbloods" })).toBeInTheDocument();
  });

  it("marks a model whose status changed, and only until the mark runs out", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <WarbandUnits sections={sectionsOf(false)} isMobile onOpen={vi.fn()} />
    );
    const card = () => screen.getByRole("article", { name: "Black Fang" });

    expect(card()).not.toHaveClass("status-flash");

    rerender(
      <WarbandUnits
        sections={sectionsOf(false, { "hero:2": { status: "knocked_down" } })}
        isMobile
        onOpen={vi.fn()}
      />
    );
    // the model (the card) and the card's status section
    expect(card()).toHaveClass("status-flash");
    expect(marks("Black Fang")).toBe(1);

    act(() => void vi.advanceTimersByTime(STATUS_MARK_MS + 10));
    expect(card()).not.toHaveClass("status-flash");
    expect(marks("Black Fang")).toBe(0);
  });

  it("marks a henchman's tile inside his group's card", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <WarbandUnits sections={sectionsOf(true)} isMobile onOpen={vi.fn()} />
    );

    expect(marks("Youngbloods")).toBe(0);

    rerender(
      <WarbandUnits
        sections={sectionsOf(true, { "henchman:2": { status: "stunned" } })}
        isMobile
        onOpen={vi.fn()}
      />
    );
    expect(marks("Youngbloods")).toBe(1);
    expect(screen.getByRole("article", { name: "Youngbloods" })).not.toHaveClass("status-flash");

    act(() => void vi.advanceTimersByTime(STATUS_MARK_MS + 10));
    expect(marks("Youngbloods")).toBe(0);
  });

  it("heads another warband's the same way, with nothing to act on", () => {
    render(<WarbandUnits sections={sectionsOf(false)} isMobile onOpen={vi.fn()} />);

    expect(headings()).toEqual(["Heroes"]);
    expect(screen.queryByRole("button", { name: "Add a unit" })).toBeNull();
  });

  it("gives a temporary unit the Kill button, and every type line its capitals", async () => {
    // William, 7 Dec 2026: "let temporary units track kills, only really need the button to do it"
    // and "battle mode unit type subtitle can we capitalise it"
    const stats = {
      movement: 9,
      weapon_skill: 3,
      ballistic_skill: 0,
      strength: 4,
      toughness: 3,
      wounds: 1,
      initiative: 4,
      attacks: 1,
      leadership: 5,
      armour_save: null,
    };
    const wolf = { key: "custom:wolf", name: "Grey", unit_type: "giant wolf", stats };
    const rosters = toParticipantRosters(battleRosters());
    const sections = battleSections(
      myParticipant({
        selected_unit_keys_json: ["hero:1", "custom:wolf"],
        custom_units_json: [wolf],
      }),
      rosters[ME.id]
    );
    const mine = actions();
    const user = setupUser();
    render(<WarbandUnits sections={sections} isMobile onOpen={vi.fn()} actions={mine} />);

    const card = screen.getByRole("article", { name: "Grey" });
    expect(within(card).getByText("Giant Wolf · Temporary")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Log a kill for Grey, 0 so far" }));
    expect(mine.onKill).toHaveBeenCalledWith("Grey", [
      expect.objectContaining({ unit: expect.objectContaining({ key: "custom:wolf" }) }),
    ]);
  });

  it("marks the models the new round stood up or knocked down, each closed by its X", async () => {
    // William, 7 Dec 2026: "an individual marker on units that stood up/went to being knocked down"
    const dismiss = vi.fn();
    const roundMarks = {
      key: (key: string) => `w1:${key}`,
      of: (key: string) =>
        key === "hero:1"
          ? ("stood_up" as const)
          : key === "henchman:2"
            ? ("knocked_down" as const)
            : null,
      dismiss,
    };
    const user = setupUser();
    render(
      <WarbandUnits
        sections={sectionsOf(true)}
        isMobile
        onOpen={vi.fn()}
        actions={actions()}
        roundMarks={roundMarks}
      />
    );

    const wolf = screen.getByRole("article", { name: "Captain Wolf" });
    expect(within(wolf).getByText("Stood up")).toBeInTheDocument();
    expect(
      within(screen.getByRole("article", { name: "Youngbloods" })).getByText("Now knocked down")
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("article", { name: "Rolf" })).queryByText("Stood up")
    ).toBeNull();

    await user.click(within(wolf).getByRole("button", { name: "Close Stood up on Captain Wolf" }));
    expect(dismiss).toHaveBeenCalledWith("hero:1");

    // a kill's strike finds each card, and a henchman's tile, by the same mark key
    expect(wolf).toHaveAttribute("data-strike-card", "w1:hero:1");
    const youngbloods = screen.getByRole("article", { name: "Youngbloods" });
    expect(youngbloods.querySelector("[data-strike-card='w1:henchman:2']")).not.toBeNull();
  });
});

describe("a stat line as a model goes out of action (William, 10 Dec 2026: crack first, then go)", () => {
  it("stays while out of action is only tapped to, so it never goes before the strike cracks it", () => {
    const sections = sectionsOf(true);
    const hero = sections.heroes[0];
    const tapped = sectionsShowing(sections, (key, server) =>
      key === hero.unit.key ? "out_of_action" : server
    );
    render(
      <WarbandUnits sections={tapped} isMobile={false} onOpen={vi.fn()} actions={actions()} />
    );
    const card = screen.getByRole("article", { name: hero.unit.displayName });
    expect(within(card).getByRole("button", { name: /status: Out of action/ })).toBeInTheDocument();
    expect(card.querySelector("[data-strike-part='stats']")).not.toBeNull();
  });

  it("goes once the server's out of action stands with no strike holding it", () => {
    const sections = sectionsOf(true, { "hero:1": { out_of_action: true } });
    const hero = sections.heroes.find((view) => view.unit.key === "hero:1");
    render(
      <WarbandUnits sections={sections} isMobile={false} onOpen={vi.fn()} actions={actions()} />
    );
    const card = screen.getByRole("article", { name: hero?.unit.displayName });
    expect(card.querySelector("[data-strike-part='stats']")).toBeNull();
  });
});
