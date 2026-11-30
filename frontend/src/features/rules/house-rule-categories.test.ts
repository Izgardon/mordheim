import { describe, expect, it } from "vitest";

import { byCategory, categoryLabel } from "./house-rule-categories";

describe("house rule categories", () => {
  it("lists rules in their categories' order, keeping the server's order within each", () => {
    const rules = [
      { id: 1, category: "battle" },
      { id: 2, category: "campaign" },
      { id: 3, category: "items" },
      { id: 4, category: "campaign" },
      { id: 5, category: "weather" },
    ];
    expect(byCategory(rules).map((rule) => rule.id)).toEqual([2, 4, 3, 1, 5]);
  });

  it("names a category this build doesn't know Campaign", () => {
    expect([categoryLabel("battle"), categoryLabel("weather")]).toEqual(["Battle", "Campaign"]);
  });
});
