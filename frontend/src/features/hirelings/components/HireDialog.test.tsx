/**
 * The hire dialog's Paid button (William, 18 Nov 2026): a fee that charges nothing but asks for
 * something in words shows the server's words and a Paid button, which sends `fee_paid` so the
 * hire records what was settled; it moves no gold, and a fee in gold never shows one. A hire's
 * warnings are the server's words (a resource paid short among them).
 */
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CAMPAIGN_ID } from "@/test/campaign-fixtures";
import { hiredSword } from "@/test/catalogue-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import type { WarbandHero } from "@/features/warbands/types/warband-types";

import { blankFee } from "../fees";
import { HIRED_SWORDS } from "../hireling-catalogue-kinds";
import HireDialog from "./HireDialog";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { warning: vi.fn(), error: vi.fn(), success: vi.fn() }),
}));

const WARBAND = { id: 9, name: "The Reiklanders", resources: [], hero_count: 1, max_heroes: 6 };
const RELIC = "One holy or unholy relic.";

const show = (fee: Partial<ReturnType<typeof blankFee>>) => {
  const entry = hiredSword({ name: "Knight Panther", hire_fee: { ...blankFee(), ...fee } });
  renderWithQueryClient(
    <HireDialog
      config={HIRED_SWORDS}
      campaignId={CAMPAIGN_ID}
      warband={WARBAND}
      heroes={[]}
      entry={entry}
      onClose={vi.fn()}
    />
  );
  return entry;
};

describe("HireDialog", () => {
  beforeEach(() => {
    fakeApi.reset();
    fakeApi.on(`POST /warbands/9/hirelings/hire/`, { id: 31, name: "Knight Panther" });
  });

  it("records a fee nothing charges when Paid is pressed, and charges no gold", async () => {
    const user = setupUser();
    show({ kind: "special", note: RELIC, settle: RELIC });

    expect(screen.getByText(RELIC)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Paid" }));
    expect(screen.getByRole("button", { name: "Paid" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Hire for 0 gc" }));

    const route = "POST /warbands/9/hirelings/hire/";
    await waitFor(() => expect(fakeApi.countOf(route)).toBe(1));
    expect(fakeApi.bodyOf(route)).toMatchObject({ price: 0, fee_paid: true });
  });

  it("sends no Paid for a fee nothing charges until it is pressed", async () => {
    const user = setupUser();
    show({ kind: "special", note: RELIC, settle: RELIC });

    await user.click(screen.getByRole("button", { name: "Hire for 0 gc" }));

    const route = "POST /warbands/9/hirelings/hire/";
    await waitFor(() => expect(fakeApi.countOf(route)).toBe(1));
    expect(fakeApi.bodyOf(route)).not.toHaveProperty("fee_paid");
  });

  it("sends a hire again with the same request key after a lost answer (the double buy)", async () => {
    const route = "POST /warbands/9/hirelings/hire/";
    fakeApi.fail(route, new Error("The server took too long to respond."));
    const user = setupUser();
    show({ gold: 80, settle: "" });

    await user.click(screen.getByRole("button", { name: "Hire for 80 gc" }));
    await waitFor(() => expect(fakeApi.countOf(route)).toBe(1));
    fakeApi.on(route, { id: 31, name: "Knight Panther" });
    await user.click(screen.getByRole("button", { name: "Hire for 80 gc" }));

    await waitFor(() => expect(fakeApi.countOf(route)).toBe(2));
    const [first, retry] = fakeApi.headersOf(route).map((headers) => headers["Idempotency-Key"]);
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(retry).toBe(first);
  });

  it("offers no Paid button for a fee in gold: it is charged and written already", () => {
    show({ gold: 80, settle: "" });

    expect(screen.queryByRole("button", { name: "Paid" })).toBeNull();
    expect(screen.getByRole("button", { name: "Hire for 80 gc" })).toBeVisible();
  });

  it("offers to let a hero go for one in a hero's place who pays gold, with the heroes full", async () => {
    // William, 8 Dec 2026: Mutiny in Marienburg's priests and the Annual's wizards pay their price
    // and take a hero's place, asking which hero goes when the heroes are full
    const user = setupUser();
    const hero = { id: 5, name: "Aldric" } as unknown as WarbandHero;
    const entry = hiredSword({ name: "Priest of Verena", hire_fee: { ...blankFee(), gold: 45 } });
    renderWithQueryClient(
      <HireDialog
        config={HIRED_SWORDS}
        campaignId={CAMPAIGN_ID}
        warband={{ ...WARBAND, hero_count: 6 }}
        heroes={[hero]}
        entry={{ ...entry, hero_place: true }}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("They take one of the heroes' places.")).toBeVisible();
    await user.selectOptions(screen.getByLabelText(/Let go/), "5");
    await user.click(screen.getByRole("button", { name: "Hire for 45 gc" }));

    const route = "POST /warbands/9/hirelings/hire/";
    await waitFor(() => expect(fakeApi.countOf(route)).toBe(1));
    expect(fakeApi.bodyOf(route)).toMatchObject({ price: 45, dismiss_hero_id: 5 });
  });

  it("shows the server's warning when the hire is paid short", async () => {
    const over = "Wyrdstone shards held 1: 1 of 2 Wyrdstone paid.";
    fakeApi.on(`POST /warbands/9/hirelings/hire/`, {
      id: 31,
      name: "Knight Panther",
      warnings: [{ code: "resource_short", message: over }],
    });
    const user = setupUser();
    show({ gold: 80, settle: "" });

    await user.click(screen.getByRole("button", { name: "Hire for 80 gc" }));

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(over, { id: "server-warning-resource_short" })
    );
  });
});
