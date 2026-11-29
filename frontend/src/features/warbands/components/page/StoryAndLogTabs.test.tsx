import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";

import { LogTab } from "./StoryAndLogTabs";

vi.mock("../../api/warbands-logs", () => ({
  listWarbandLogPage: vi.fn().mockResolvedValue({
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
    ],
    next: null,
    features: [],
  }),
}));

describe("LogTab", () => {
  // William, 29 Nov 2026: an aftermath roll's Undo keeps its line, marked undone
  it("strikes an undone line through and says so", async () => {
    renderWithQueryClient(<LogTab campaignId={1} warbandId={9} />);
    expect(await screen.findByText("(undone)", { exact: false })).toBeVisible();
    expect(document.querySelector("s")).not.toBeNull();
  });
});
