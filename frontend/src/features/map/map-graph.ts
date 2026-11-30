import type { CampaignMapPage, MapConnection, MapDistrict } from "./types";

const byName = (a: MapDistrict, b: MapDistrict) => a.name.localeCompare(b.name);

/** The districts a road joins this one to, by name. */
export function neighboursOf(page: Pick<CampaignMapPage, "districts" | "connections">, id: number) {
  const ids = new Set(
    page.connections.flatMap((road) => (road.a === id ? [road.b] : road.b === id ? [road.a] : []))
  );
  return page.districts.filter((district) => ids.has(district.id)).sort(byName);
}

/** The road between two districts, either way, or undefined. */
export function roadBetween(connections: MapConnection[], a: number, b: number) {
  const [low, high] = a < b ? [a, b] : [b, a];
  return connections.find((road) => road.a === low && road.b === high);
}

/** The districts whose name holds the words typed: those starting with them first, then by name. */
export function searchDistricts(districts: MapDistrict[], query: string) {
  const words = query.trim().toLowerCase();
  if (!words) return [];
  const starts = (district: MapDistrict) => (district.name.toLowerCase().startsWith(words) ? 0 : 1);
  return districts
    .filter((district) => district.name.toLowerCase().includes(words))
    .sort((a, b) => starts(a) - starts(b) || byName(a, b));
}

/** The page with this district as the server answered it (moved, edited, taken or added). */
export function withDistrict(page: CampaignMapPage, saved: MapDistrict): CampaignMapPage {
  const held = page.districts.some((district) => district.id === saved.id);
  const districts = held
    ? page.districts.map((district) => (district.id === saved.id ? saved : district))
    : [...page.districts, saved].sort(byName);
  return { ...page, districts };
}

/** The page without this district and its roads. */
export function withoutDistrict(page: CampaignMapPage, id: number): CampaignMapPage {
  return {
    ...page,
    districts: page.districts.filter((district) => district.id !== id),
    connections: page.connections.filter((road) => road.a !== id && road.b !== id),
  };
}

/** The page with this road (once) or without the one of this id. */
export function withRoad(page: CampaignMapPage, road: MapConnection): CampaignMapPage {
  if (page.connections.some((held) => held.id === road.id)) return page;
  return { ...page, connections: [...page.connections, road] };
}

export function withoutRoad(page: CampaignMapPage, id: number): CampaignMapPage {
  return { ...page, connections: page.connections.filter((road) => road.id !== id) };
}

/** The district a road's ends point to, by id, for drawing it; a road to a missing one is left out. */
export function roadEnds(page: Pick<CampaignMapPage, "districts" | "connections">) {
  const ids = new Map(page.districts.map((district) => [district.id, district]));
  return page.connections.flatMap((road) => {
    const a = ids.get(road.a);
    const b = ids.get(road.b);
    return a && b ? [{ road, a, b }] : [];
  });
}
