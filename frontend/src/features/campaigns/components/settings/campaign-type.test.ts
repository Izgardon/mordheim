import { describe, expect, it } from "vitest";

import {
  BOTH_TYPES_WARNING,
  CAMPAIGN_TYPES,
  NORMAL_CAMPAIGN,
  campaignTypeText,
} from "./campaign-type";

// William, 10 Dec 2026: neither is a normal campaign, one says what it enables, both warn
describe("campaignTypeText", () => {
  it("calls neither a normal campaign", () => {
    expect(campaignTypeText({})).toEqual({ lines: [NORMAL_CAMPAIGN], warning: "" });
  });

  it("says what the one picked enables", () => {
    expect(campaignTypeText({ enable_map: true })).toEqual({
      lines: [CAMPAIGN_TYPES[1].line],
      warning: "",
    });
  });

  it("warns that both contradict in victory", () => {
    const both = campaignTypeText({ enable_campaign_points: true, enable_map: true });
    expect(both.lines).toEqual(CAMPAIGN_TYPES.map((type) => type.line));
    expect(both.warning).toBe(BOTH_TYPES_WARNING);
  });
});
