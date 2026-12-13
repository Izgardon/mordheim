import { describe, expect, it } from "vitest";

import {
  REFERENCE_LINKS,
  REFERENCE_SECTIONS,
  RULES_LINKS,
  campaignLinks,
  campaignSectionTitle,
  isBattlePath,
  mobileNavActiveId,
  warbandLinks,
} from "./campaign-nav";

describe("isBattlePath", () => {
  it("is a battle's own screens, not the Battles page (which keeps the campaign's nav)", () => {
    expect(isBattlePath("/campaigns/1/battles")).toBe(false);
    expect(isBattlePath("/campaigns/1/battles/")).toBe(false);
    expect(isBattlePath("/campaigns/1/battles/7")).toBe(true);
    expect(isBattlePath("/campaigns/1/battles/7/prebattle")).toBe(true);
    expect(isBattlePath("/campaigns/1/battles/7/active")).toBe(true);
    expect(isBattlePath("/campaigns/1/warband")).toBe(false);
  });

  it("titles the Battles page Battles and a battle Battle", () => {
    expect(campaignSectionTitle("/campaigns/1/battles")).toBe("Battles");
    expect(campaignSectionTitle("/campaigns/1/battles/7/prebattle")).toBe("Battle");
    expect(campaignSectionTitle("/campaigns/1/warbands/4/fallen")).toBe("Fallen");
  });
});

describe("References and Rules", () => {
  it("are two sections that share the phone's Reference button", () => {
    expect(REFERENCE_SECTIONS.map((section) => section.title)).toEqual(["References", "Rules"]);
    expect(RULES_LINKS.map((link) => link.path)).toEqual([
      "rules",
      "house-rules",
      "campaign-rules",
    ]);
    expect(REFERENCE_LINKS.map((link) => link.path)).not.toContain("rules");
    for (const path of ["rules", "house-rules", "campaign-rules", "items", "bestiary", "search"]) {
      expect(mobileNavActiveId(`/campaigns/1/${path}`)).toBe("reference");
    }
    expect(campaignSectionTitle("/campaigns/1/house-rules")).toBe("House rules");
    expect(campaignSectionTitle("/campaigns/1/campaign-rules")).toBe("Campaign rules");
    expect(campaignSectionTitle("/campaigns/1/items")).toBe("Wargear");
  });
});

describe("the campaign's Account page", () => {
  it("is titled Account and belongs to the Settings tab, as the campaign's settings do", () => {
    expect(campaignSectionTitle("/campaigns/1/account")).toBe("Account");
    expect(mobileNavActiveId("/campaigns/1/account")).toBe("settings");
    expect(mobileNavActiveId("/campaigns/1/settings")).toBe("settings");
  });
});

describe("My warband's links", () => {
  it("open the Locations page from Locations (William, 7 Nov 2026: 'clicking locations in nav takes you there')", () => {
    const links = warbandLinks({
      enable_encampments: true,
      enable_map: true,
      enable_locations: true,
    });
    expect(links.map((link) => [link.label, link.path])).toEqual([
      ["Warband", "warband"],
      ["Trade locations", "locations"],
    ]);
    expect(mobileNavActiveId("/campaigns/1/locations")).toBe("warband");
    expect(campaignSectionTitle("/campaigns/1/locations")).toBe("Trade locations");
    expect(warbandLinks({ enable_encampments: false, enable_locations: false })).toHaveLength(1);
  });
});

// William, 2 Dec 2026: "encampments and map should be a campaign page not warband page link"
describe("The campaign's links", () => {
  it("are the overview and the scenarios, then the encampments and the map while they are on", () => {
    const links = campaignLinks({
      enable_encampments: true,
      enable_map: true,
      enable_locations: true,
    });
    expect(links.map((link) => [link.label, link.path])).toEqual([
      ["Campaign", ""],
      ["Scenarios", "scenarios"],
      ["Encampments", "encampments"],
      ["Campaign map", "map"],
    ]);
    expect(campaignLinks({ enable_encampments: false, enable_map: false })).toHaveLength(2);
    expect(mobileNavActiveId("/campaigns/1/encampments")).toBe("campaign");
    expect(mobileNavActiveId("/campaigns/1/map")).toBe("campaign");
    expect(campaignSectionTitle("/campaigns/1/map")).toBe("Campaign map");
    expect(campaignSectionTitle("/campaigns/1/encampments")).toBe("Encampments");
  });
});

describe("The Scenarios page", () => {
  it("belongs to the campaign (William, 24 Nov 2026), its title on a phone's bar", () => {
    expect(mobileNavActiveId("/campaigns/1/scenarios")).toBe("campaign");
    expect(campaignSectionTitle("/campaigns/1/scenarios")).toBe("Scenarios");
  });
});
