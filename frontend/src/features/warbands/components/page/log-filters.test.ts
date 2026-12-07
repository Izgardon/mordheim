import { describe, expect, it } from "vitest";

import { categoryOptions, entriesLine } from "./log-filters";

describe("the log's filters", () => {
  it("offer All, then each category the log holds by its name", () => {
    expect(categoryOptions(["battle", "trading_action"])).toEqual([
      { id: "all", label: "All" },
      { id: "battle", label: "Battle" },
      { id: "trading_action", label: "Trading action" },
    ]);
  });

  it("count the entries the filters keep, and say when none match", () => {
    expect(entriesLine(1, false)).toBe("1 entry");
    expect(entriesLine(12, true)).toBe("12 entries");
    expect(entriesLine(0, true)).toBe("No entries match.");
    expect(entriesLine(0, false)).toBe("No entries yet.");
  });
});
