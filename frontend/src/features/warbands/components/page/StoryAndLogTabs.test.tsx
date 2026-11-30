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
    next: null,
    features: [],
  }),
}));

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
    const part = await screen.findByText("= 12: Dead");
    const strike = part.closest("s");
    expect(strike).not.toBeNull();
    expect(strike?.className).toContain("[&_*]:line-through");
  });
});
