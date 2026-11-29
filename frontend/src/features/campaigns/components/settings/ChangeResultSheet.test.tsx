/**
 * Settings → Battles' Change result (William, 29 Nov 2026: "Yes in settings page changing a result
 * would be helpful"): the battle's result now, the winners picked as the result entry picks them,
 * and one POST; the server words everything else and warns of nothing.
 */
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import { ChangeResultSheet } from "./ChangeResultSheet";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const PATH = "/campaigns/1/battles/4/change-result/";
const choices = {
  battle: { id: 4, number: 6, scenario: "Skirmish" },
  warbands: [
    { id: 11, name: "Monks", player: "Anna", result: "won" },
    { id: 12, name: "Rats", player: "Ben", result: "lost" },
  ],
};

beforeEach(() => {
  fakeApi.reset();
  vi.mocked(toast.success).mockClear();
  fakeApi.on(`GET ${PATH}`, choices);
});

const open = (onClose = vi.fn()) => {
  renderWithQueryClient(<ChangeResultSheet campaignId={1} battleId={4} onClose={onClose} />);
  return onClose;
};

describe("Change result", () => {
  it("shows the result now and changes it to the warbands picked", async () => {
    const user = setupUser();
    fakeApi.on(`POST ${PATH}`, {});
    const onClose = open();

    expect(await screen.findByText("Monks won")).toBeInTheDocument();
    expect(screen.getByText("Battle 6 · Skirmish")).toBeInTheDocument();
    const change = screen.getByRole("button", { name: "Change result" });
    expect(change).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Rats/ }));
    await user.click(screen.getByRole("button", { name: /Monks/ }));
    await user.click(change);

    await waitFor(() =>
      expect(fakeApi.bodyOf(`POST ${PATH}`)).toEqual({ winners: [12], losers: [11] })
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Result changed."));
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByText(/experience/i)).not.toBeInTheDocument();
  });

  it("changes it to no winner when none is picked", async () => {
    const user = setupUser();
    fakeApi.on(`POST ${PATH}`, {});
    open();

    await user.click(await screen.findByRole("button", { name: /Monks/ }));
    await user.click(screen.getByRole("button", { name: "Change to no winner" }));

    await waitFor(() =>
      expect(fakeApi.bodyOf(`POST ${PATH}`)).toEqual({ winners: [], losers: [] })
    );
  });

  it("shows the server's refusal and stays open", async () => {
    const user = setupUser();
    fakeApi.fail(
      `POST ${PATH}`,
      new Error("Only the campaign's owner and admins can change a battle's result")
    );
    const onClose = open();

    await user.click(await screen.findByRole("button", { name: /Rats/ }));
    await user.click(screen.getByRole("button", { name: "Change result" }));

    expect(
      await screen.findByText("Only the campaign's owner and admins can change a battle's result")
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
