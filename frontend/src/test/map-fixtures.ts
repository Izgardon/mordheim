import type { CampaignMapPage, MapDistrict } from "@/features/map/types";
import type { CampaignRule } from "@/features/rules/types/rule-types";

/** One of the map's own rules (kind `map`), as the map's read carries it. */
export const makeMapRule = (overrides: Partial<CampaignRule> = {}): CampaignRule => ({
  id: 21,
  campaign_id: 1,
  kind: "map",
  title: "Explore the districts",
  body: "Each battle takes place in one of the districts of Mordheim.",
  umbrella: "",
  order: 0,
  chart: null,
  ...overrides,
});

export const makeDistrict = (overrides: Partial<MapDistrict> = {}): MapDistrict => ({
  id: 1,
  name: "Middle Bridge",
  x: 46.7,
  y: 48.4,
  rules: [
    {
      title: "Advantage",
      text: "The warband that controls the bridge has installed a toll here.",
    },
    { title: "Hard Fought", text: "A warband must control this district to gain its advantages." },
  ],
  colour: "",
  holder: null,
  capabilities: { take: true, give_up: false },
  ...overrides,
});

/** Three districts: Middle Bridge joined to Rich Quarter and The Rock. */
export const makeMapPage = (overrides: Partial<CampaignMapPage> = {}): CampaignMapPage => ({
  map: { background: "mordheim", image: null },
  rules: [],
  districts: [
    makeDistrict(),
    makeDistrict({ id: 2, name: "Rich Quarter", x: 30, y: 30, rules: [] }),
    makeDistrict({
      id: 3,
      name: "The Rock",
      x: 50,
      y: 70,
      rules: [],
      holder: { id: 9, name: "Rats", player: "Rex", colour: "#aa2222" },
      capabilities: { take: true, give_up: false },
    }),
  ],
  connections: [
    { id: 10, a: 1, b: 2 },
    { id: 11, a: 1, b: 3 },
  ],
  takers: [{ id: 7, name: "Monks", mine: true }],
  ...overrides,
});
