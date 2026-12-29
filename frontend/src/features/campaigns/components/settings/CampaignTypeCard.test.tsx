/**
 * Settings → Campaign type: campaign points and the campaign map, with the plots under campaign
 * points (William, 29 Dec 2026: "Plots should be under campaign points not map").
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { campaignSummary } from "@/test/campaign-fixtures";
import { fakeApi } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/query-test-utils";

import CampaignTypeCard from "./CampaignTypeCard";

vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  apiRequest: (await import("@/test/fake-api")).fakeApi.apiRequest,
}));

beforeEach(() => fakeApi.reset());

describe("the campaign type card", () => {
  it("puts the plots under campaign points, before the map", async () => {
    const campaign = campaignSummary({ enable_campaign_points: true, enable_map: true });
    renderWithQueryClient(<CampaignTypeCard campaign={campaign} />);

    const plots = await screen.findByText("Plots");
    const points = screen.getByRole("switch", { name: "Campaign points" });
    const map = screen.getByRole("switch", { name: "Campaign map" });
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(points, plots)).toBe(true);
    expect(follows(plots, map)).toBe(true);
  });

  it("has no plots while campaign points are off", () => {
    renderWithQueryClient(
      <CampaignTypeCard campaign={campaignSummary({ enable_campaign_points: false })} />
    );
    expect(screen.queryByText("Plots")).toBeNull();
  });
});
