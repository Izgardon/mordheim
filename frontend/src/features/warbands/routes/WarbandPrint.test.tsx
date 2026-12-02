/**
 * The printable roster (William, 2 Dec 2026, feature idea 3): the warband's sheet laid out for
 * paper, which prints itself once when the ⋯ menu's Print opens it, and shows a workshop's
 * warband's cost in place of gold.
 */
import { screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { makeHenchmenGroup, makeHero, sword } from "@/test/warband-fixtures";

import WarbandPrint from "./WarbandPrint";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const SHEET = {
  warband: {
    id: 9,
    name: "Iron Vultures",
    campaign_id: 7,
    gold: 120,
    wins: 2,
    losses: 1,
    max_units: 15,
    warband_type: { id: 1, name: "Reiklanders" },
  },
  summary: { rating: 142, unit_count: 9, resources: [{ id: 1, name: "Wyrdstone", amount: 3 }] },
  capabilities: {},
  rules: [{ id: 2, title: "Expert Swordsmen", description: "Re-roll misses on the charge." }],
  heroes: [makeHero({ id: 5, name: "Konrad Adler", is_leader: true, items: [sword], xp: 26 })],
  henchmen_groups: [
    makeHenchmenGroup({
      id: 6,
      name: "Eagle Guard",
      unit_type: "Warrior",
      henchmen: [
        { id: 1, name: "Bruno", dead: false },
        { id: 2, name: "Lukas", dead: true },
      ],
    }),
  ],
  hirelings: [],
};

const show = (path: string) =>
  renderWithQueryClient(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/campaigns/:id/warbands/:warbandId/print" element={<WarbandPrint />} />
        <Route path="/workshop/:id/warbands/:warbandId/print" element={<WarbandPrint />} />
      </Routes>
    </MemoryRouter>
  );

describe("the printable roster", () => {
  const print = vi.fn();
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on("GET /campaigns/7/", { id: 7, name: "The Shattered Crown" });
    fakeApi.on("GET /warbands/9/sheet/", SHEET);
    vi.stubGlobal("print", print);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    print.mockReset();
  });

  it("lays out the warband's facts, each unit and its rules, and prints once when asked", async () => {
    show("/campaigns/7/warbands/9/print?print=1");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Iron Vultures" })
    ).toBeInTheDocument();
    expect(screen.getByText("The Shattered Crown · Reiklanders")).toBeInTheDocument();
    expect(screen.getByText("Gold").nextSibling).toHaveTextContent("120 gc");
    expect(screen.getByText("Warriors").nextSibling).toHaveTextContent("9 of 15");
    expect(screen.getByText("Record").nextSibling).toHaveTextContent("2–1");
    expect(screen.getByText("Wyrdstone").nextSibling).toHaveTextContent("3");
    const konrad = screen.getByRole("article", { name: "Konrad Adler" });
    expect(konrad).toHaveTextContent("Leader · Captain");
    expect(konrad).toHaveTextContent("Kit: Sword");
    expect(konrad).toHaveTextContent("XP 26 · next advance at 28");
    expect(
      within(konrad)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent)
    ).toEqual(["M", "WS", "BS", "S", "T", "W", "I", "A", "Ld", "Sv"]);
    const guard = screen.getByRole("article", { name: "Eagle Guard" });
    expect(guard).toHaveTextContent("Warrior · 1 model");
    expect(guard).toHaveTextContent("Models: Bruno");
    expect(guard).not.toHaveTextContent("Lukas");
    expect(screen.getByRole("article", { name: "Expert Swordsmen" })).toHaveTextContent(
      "Re-roll misses on the charge."
    );
    await vi.waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("link", { name: "Back to the warband" })).toHaveAttribute(
      "href",
      "/campaigns/7/warbands/9"
    );
  });

  it("waits for Print when opened without asking, and shows a workshop's cost for gold", async () => {
    fakeApi.on("GET /warbands/9/sheet/", {
      ...SHEET,
      workshop: { cost: 487, share_code: "AB12CD34" },
      summary: { ...SHEET.summary, workshop: { cost: 487 } },
    });
    show("/workshop/7/warbands/9/print");

    expect(await screen.findByText("Cost")).toBeInTheDocument();
    expect(screen.getByText("Cost").nextSibling).toHaveTextContent("487 gc");
    expect(screen.queryByText("Gold")).toBeNull();
    expect(screen.queryByText("Record")).toBeNull();
    expect(print).not.toHaveBeenCalled();
    screen.getByRole("button", { name: "Print" }).click();
    expect(print).toHaveBeenCalledTimes(1);
  });
});
