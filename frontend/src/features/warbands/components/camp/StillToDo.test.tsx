import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";
import { setupUser } from "@/test/user-event";

import StillToDo from "./StillToDo";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

const URL = "/warbands/3/battles/41/still-to-do/";
const row = {
  key: "hero:1",
  unit: "Ana",
  result: "Captured",
  left: "Settle his capture with his captor: a ransom, an exchange, or what the captor's warband does.",
  done: false,
};

beforeEach(() => fakeApi.reset());

describe("StillToDo", () => {
  // William, 1 Dec 2026: "i like the injuries in a still to do with checkbox"
  it("lists what is left in the server's words and ticks a row Done on the server", async () => {
    const user = setupUser();
    fakeApi.on(`GET ${URL}`, { rows: [row], can_tick: true });
    fakeApi.on(`POST ${URL}`, { rows: [{ ...row, done: true }], can_tick: true });
    renderWithQueryClient(<StillToDo campaignId={1} warbandId={3} battleId={41} />);

    const box = await screen.findByRole("checkbox", { name: /Ana · Captured/ });
    expect(screen.getByText(/a ransom, an exchange/)).toBeVisible();
    await user.click(box);

    expect(fakeApi.requests().at(-1)).toEqual({
      method: "POST",
      path: URL,
      body: { key: "hero:1", done: true },
    });
    expect(await screen.findByRole("checkbox", { name: /Ana · Captured/ })).toBeChecked();
  });

  it("can't be ticked by someone who may only read the warband, and shows nothing when empty", async () => {
    fakeApi.on(`GET ${URL}`, { rows: [row], can_tick: false });
    const { unmount } = renderWithQueryClient(
      <StillToDo campaignId={1} warbandId={3} battleId={41} />
    );
    expect(await screen.findByRole("checkbox", { name: /Ana · Captured/ })).toBeDisabled();
    unmount();

    fakeApi.reset();
    fakeApi.on(`GET ${URL}`, { rows: [], can_tick: true });
    const { container } = renderWithQueryClient(
      <StillToDo campaignId={1} warbandId={3} battleId={41} />
    );
    await Promise.resolve();
    expect(within(container).queryByText("Still to do")).toBeNull();
  });
});
