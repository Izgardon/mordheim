import type { CampaignRule } from "@/features/rules/types/rule-types";

/** One titled line of a district's rules ("Advantage", "Hard fought"); either part may be blank. */
export type DistrictRule = { title: string; text: string };

/** The warband holding a district, with its player's name and its colour (its dice colour). */
export type DistrictHolder = { id: number; name: string; player: string; colour: string };

/**
 * A place on the campaign map (William, 30 Nov 2026): its place as percentages of the picture, its
 * rules, an optional marker colour, who holds it (null: nobody), and what you may do with it.
 */
export type MapDistrict = {
  id: number;
  name: string;
  x: number;
  y: number;
  rules: DistrictRule[];
  colour: string;
  holder: DistrictHolder | null;
  capabilities: { take: boolean; give_up: boolean };
};

/** A road between two districts, either way (`a` is the lower id). */
export type MapConnection = { id: number; a: number; b: number };

export type MapBackground = "mordheim" | "plain" | "image";

/** The uploaded picture's facts: its hash (its URL version), type and size in pixels. */
export type MapImage = { hash: string; type: string; width: number; height: number };

export type MapPicture = { background: MapBackground; image: MapImage | null };

/** A warband you may take a district for: yours, or any for one who manages the map. */
export type MapTaker = { id: number; name: string; mine: boolean };

/** The map whole, as `GET campaigns/<id>/map/` answers it; `rules` are its own (kind `map`). */
export type CampaignMapPage = {
  map: MapPicture;
  rules: CampaignRule[];
  districts: MapDistrict[];
  connections: MapConnection[];
  takers: MapTaker[];
};

export type DistrictPayload = Partial<Pick<MapDistrict, "name" | "x" | "y" | "rules" | "colour">>;

export type MapWarning = { code: string; message: string };

/** What a take or give up answers: the district as it now stands, and the warnings. */
export type DistrictHoldingAnswer = { district: MapDistrict; warnings: MapWarning[] };
