import { describe, expect, it } from "vitest";

import {
  CAMPAIGN_CAPABILITIES,
  campaignCapabilities,
  isArchived,
  readCapabilities,
} from "./capabilities";

describe("readCapabilities", () => {
  it("reads only true as true, and every missing or unknown key as false (fails closed)", () => {
    const flags = readCapabilities(["edit", "trade", "delete"] as const, {
      edit: true,
      trade: "yes",
      extra: true,
    });

    expect(flags).toEqual({ edit: true, trade: false, delete: false });
  });

  it("gives every flag false without a payload", () => {
    expect(readCapabilities(["edit"] as const, undefined)).toEqual({ edit: false });
    expect(readCapabilities(["edit"] as const, null)).toEqual({ edit: false });
  });
});

describe("campaignCapabilities", () => {
  it("has every campaign flag, true only where the payload says so", () => {
    const flags = campaignCapabilities({ capabilities: { start: true, manage_battles: true } });

    expect(Object.keys(flags)).toEqual([...CAMPAIGN_CAPABILITIES]);
    expect(flags.start).toBe(true);
    expect(flags.manage_battles).toBe(true);
    expect(flags.edit_settings).toBe(false);
  });

  it("is all false for no campaign, or a campaign read without its flags", () => {
    expect(Object.values(campaignCapabilities(null)).some(Boolean)).toBe(false);
    expect(Object.values(campaignCapabilities({})).some(Boolean)).toBe(false);
  });
});

describe("isArchived", () => {
  it("reads the campaign's archived_at", () => {
    expect(isArchived({ archived_at: "2026-10-20T10:00:00Z" })).toBe(true);
    expect(isArchived({ archived_at: null })).toBe(false);
    expect(isArchived({})).toBe(false);
    expect(isArchived(null)).toBe(false);
  });
});
