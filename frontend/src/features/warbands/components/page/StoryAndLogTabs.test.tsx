import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";
import { pickOption } from "@/test/select";
import { setupUser } from "@/test/user-event";

import { listWarbandLogPage } from "../../api/warbands-logs";
import { LogTab } from "./StoryAndLogTabs";

const PAGE = {
  results: [
    {
      id: 2,
      warband_id: 9,
      parent_id: null,
      feature: "notes",
      entry_type: "kept",
      payload: { message: "Ulla is captured" },
      created_at: "2026-11-29T10:00:00Z",
      undone_at: "2026-11-29T10:01:00Z",
    },
    {
      id: 3,
      warband_id: 9,
      parent_id: null,
      feature: "personnel",
      entry_type: "serious_injury",
      payload: {
        unit_name: "Hans",
        rolls: [1, 2],
        roll_type: "d66",
        result_code: "12",
        result_label: "Dead",
      },
      created_at: "2026-11-29T10:02:00Z",
      undone_at: "2026-11-29T10:03:00Z",
    },
  ],
  next_cursor: null,
  features: [],
};

vi.mock("../../api/warbands-logs", () => ({ listWarbandLogPage: vi.fn() }));

const listPage = vi.mocked(listWarbandLogPage);
const lastAsked = () => listPage.mock.calls[listPage.mock.calls.length - 1][1];

beforeEach(() => {
  listPage.mockReset();
  listPage.mockResolvedValue(PAGE);
});

describe("LogTab", () => {
  // William, 29 Nov 2026: an aftermath roll's Undo keeps its line, marked undone
  it("strikes an undone line through and says so", async () => {
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    expect((await screen.findAllByText("(undone)", { exact: false }))[0]).toBeVisible();
    expect(document.querySelector("s")).not.toBeNull();
  });

  // A roll's line is built of inline-flex parts, which a strike on the line alone never reaches.
  it("strikes every part of an undone roll's line, not only its wrapper", async () => {
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    const part = await screen.findByText("D66"); // the dice badge, a part of its own
    const strike = part.closest("s");
    expect(strike).not.toBeNull();
    expect(strike?.className).toContain("[&_*]:line-through");
  });
});

// William, 7 Dec 2026: "spruce up the log ... in terms of filtering, sorting etc so i could
// theoretically go and find something i needed"
describe("LogTab's search, Category and order", () => {
  beforeEach(() => {
    listPage.mockImplementation(async (_warbandId, page) => ({
      ...PAGE,
      results: page.q === "nothing" ? [] : PAGE.results,
      features: ["battle", "personnel", "items"],
      count: page.q === "nothing" ? 0 : 2,
    }));
  });

  it("counts the entries the filters keep", async () => {
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    expect(await screen.findByText("2 entries")).toBeVisible();
  });

  it("asks the server for the typed words once typing stops, and says when none match", async () => {
    const user = setupUser();
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    await user.type(await screen.findByRole("searchbox", { name: "Search the log" }), "nothing");

    expect(await screen.findByText("No entries match.")).toBeVisible();
    expect(lastAsked()).toMatchObject({ q: "nothing", feature: "", order: "newest" });
    expect(listPage.mock.calls.some(([, page]) => page.q === "noth")).toBe(false);
  });

  it("filters by a category from the dropdown", async () => {
    const user = setupUser();
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    const category = await screen.findByRole("combobox", { name: "Category" });
    expect(category).toHaveTextContent("All categories");

    await pickOption(user, category, "Personnel");
    await waitFor(() => expect(lastAsked()).toMatchObject({ feature: "personnel" }));
  });

  it("sorts oldest first from the arrows button, and pages on to newer entries", async () => {
    listPage.mockResolvedValue({ ...PAGE, next_cursor: "c2", features: ["battle"], count: 30 });
    const user = setupUser();
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    await user.click(await screen.findByRole("button", { name: "Sorted by Newest first" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Oldest first" }));

    await waitFor(() => expect(lastAsked()).toMatchObject({ order: "oldest" }));
    expect(await screen.findByRole("button", { name: "Newer entries" })).toBeVisible();
  });
});
