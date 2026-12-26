import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import CampaignPageSkeleton from "./CampaignPageSkeleton";

describe("CampaignPageSkeleton", () => {
  it.each([
    ["/campaigns/3", "Loading the overview"],
    ["/campaigns/3/battles", "Loading the battles"],
    ["/campaigns/3/battles/8/postbattle", "Loading the post battle"],
    ["/campaigns/3/battles/8/active", "Loading the battle"],
    ["/campaigns/3/battles/8/prebattle", "Loading the battle"],
    ["/campaigns/3/warband", "Loading the warband"],
    ["/campaigns/3/warbands/12", "Loading the warband"],
    ["/campaigns/3/settings", "Loading the settings"],
    ["/campaigns/3/skills", "Loading the reference"],
    ["/campaigns/3/house-rules", "Loading the reference"],
  ])("shows the skeleton of the page at %s", (pathname, label) => {
    render(<CampaignPageSkeleton pathname={pathname} />);

    expect(screen.getByRole("status", { name: label })).toHaveAttribute("aria-busy", "true");
  });

  // William, 24 Dec 2026: "can we have that city background on all campaign section pages"
  it.each([
    ["/campaigns/3", true],
    ["/campaigns/3/scenarios", true],
    ["/campaigns/3/encampments", true],
    ["/campaigns/3/map", true],
    ["/campaigns/3/skills", false],
    ["/campaigns/3/warband", false],
  ])("draws the city behind the Campaign section's pages alone: %s", (pathname, city) => {
    const { container } = render(<CampaignPageSkeleton pathname={pathname} />);

    expect(container.querySelector("[data-skyline]") !== null).toBe(city);
  });
});
