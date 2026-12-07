import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { blankFee } from "@/features/hirelings/fees";
import { rollDie } from "@/lib/dice";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import CampRows from "./CampRows";
import type { OpenCamp } from "./camp-types";

vi.mock("@/lib/dice", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/dice")>()),
  rollDie: vi.fn(),
}));

const draft = { unit_results: {}, upkeep: { pay_upkeep: true, entries: {} }, camp: {} };

const show = (camp: Partial<OpenCamp> = {}) => {
  const save = vi.fn().mockResolvedValue(undefined);
  renderWithQueryClient(
    <CampRows
      camp={
        {
          draft,
          save,
          gold: 120,
          hirelings: [],
          campaign: null,
          bought: false,
          focus: null,
          isMobile: false,
          me: { selected_unit_keys_json: ["hireling:4", "hireling:5"] },
          ...camp,
        } as unknown as OpenCamp
      }
      onSell={vi.fn()}
      onRecruit={vi.fn()}
    />
  );
  return save;
};

describe("CampRows", () => {
  beforeEach(() => {
    vi.mocked(rollDie).mockReset();
  });

  it("takes the veterans' 2D6 typed in, as the roll does", async () => {
    const user = setupUser();
    const save = show();
    await user.type(screen.getByLabelText("First D6 rolled"), "5");
    await user.keyboard("3");
    expect(save).toHaveBeenCalledWith({ ...draft, camp: { veterans: { dice: [5, 3], spent: 0 } } });
    expect(rollDie).not.toHaveBeenCalled();

    vi.mocked(rollDie).mockReturnValueOnce(5).mockReturnValueOnce(3);
    await user.click(screen.getByRole("button", { name: "2D6" }));
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
  });

  it("says nothing is sold yet, never repeats its own title", () => {
    show();
    expect(screen.getByText("Nothing sold yet")).toBeInTheDocument();
    expect(screen.queryByText("Sell resource")).toBeNull();
  });

  it("has no Blood pacts row unless the campaign has them on", () => {
    show();
    expect(screen.queryByText("Blood pacts")).toBeNull();
  });

  it("offers Recruit once the pool is rolled", () => {
    show({ draft: { ...draft, camp: { veterans: { dice: [5, 3], spent: 2 } } } as never });
    expect(screen.getByText("6 XP available")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recruit" })).toBeInTheDocument();
    expect(screen.queryByLabelText("First D6 rolled")).toBeNull();
  });

  // William, 18 Nov 2026: an upkeep with no gold still gets a button that says Paid, which logs it
  it("says what an upkeep nothing charges asks, and its button reads Paid", async () => {
    const user = setupUser();
    const note = "Half of the warband's earnings, after each battle.";
    const entries = { "hireling:4": { unit_name: "Sigmund", cost: null } };
    const save = show({
      draft: { ...draft, upkeep: { pay_upkeep: true, entries } } as never,
      resources: [],
      hirelings: [
        { id: 4, name: "Sigmund", upkeep_fee: { ...blankFee(), kind: "special", settle: note } },
      ] as never,
    });

    expect(screen.getByText(note)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Paid" }));

    expect(save).toHaveBeenCalledWith({
      ...draft,
      upkeep: {
        pay_upkeep: true,
        entries: { "hireling:4": { unit_name: "Sigmund", cost: 0, resources: [], paid: true } },
      },
    });
  });

  it("keeps the tick Pay where it charges, or has nothing to record", () => {
    const note = "A relic.";
    const words = { ...blankFee(), kind: "special" as const, settle: note };
    const entries = {
      "hireling:4": { unit_name: "Sigmund", cost: null },
      "hireling:5": { unit_name: "The Foole", cost: null },
      "hireling:6": { unit_name: "Gwen", cost: 20 },
    };
    show({
      draft: { ...draft, upkeep: { pay_upkeep: true, entries } } as never,
      resources: [],
      hirelings: [
        { id: 4, name: "Sigmund", upkeep_fee: words }, // his words are his to settle: Paid
        { id: 5, name: "The Foole", upkeep_fee: blankFee() }, // no gold, no words: nothing to record
        { id: 6, name: "Gwen", upkeep_fee: words }, // gold over the words, so the tick pays too
      ] as never,
    });

    expect(screen.getAllByRole("button", { name: "Paid" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Pay" })).toHaveLength(2);
  });

  it("adds the Blood pacts row with its own 2D6 while they are on", () => {
    show({
      campaign: { enable_blood_pacts: true } as never,
      hirelings: [
        { id: 4, name: "Grukk", can_blood_pact: true, blood_pact_bonus: 1 },
        { id: 5, name: "Sworn", can_blood_pact: false },
      ] as never,
    });

    expect(screen.getByText("Blood pacts")).toBeVisible();
    expect(screen.getByText("2D6 each, a 12 forms a pact")).toBeVisible();
    expect(screen.getByText("Grukk")).toBeVisible();
    expect(screen.queryByText("Sworn")).toBeNull();
    expect(screen.getAllByLabelText("First D6 rolled")).toHaveLength(2); // the veterans' and his
  });

  // William, 29 Nov 2026: the third step charged it, so camp says what was paid and offers no Pay
  it("reads the upkeep as paid once the post-game is done", () => {
    const entries = { "hireling:6": { unit_name: "Gwen", cost: 20 } };
    show({
      done: true,
      draft: { ...draft, upkeep: { pay_upkeep: true, entries } } as never,
      resources: [],
      hirelings: [{ id: 6, name: "Gwen", upkeep_fee: blankFee() }] as never,
    });

    expect(screen.getByText("Paid 20 gc")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    expect(screen.getByText("120 gc to spend")).toBeVisible(); // already out of the gold
  });
});
