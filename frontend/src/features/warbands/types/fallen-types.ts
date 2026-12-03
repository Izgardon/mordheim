import type { UnitAccolade } from "@/features/accolades/types";

/**
 * One of the warband's dead as the Hall of the Fallen remembers him (`GET warbands/<id>/fallen/`):
 * a hero, a hired sword or a dramatis persona, never a henchman. Every line is the server's:
 * `death` ("Slain by Grukk (Ogre) of The Green Tide at Battle 7."), his advances and the names of
 * those he killed.
 */
export type FallenUnit = {
  /** His key in a battle ("hero:12", "hireling:4"). */
  key: string;
  kind: "hero" | "hireling";
  id: number;
  name: string;
  type: string;
  xp: number;
  died_at: string | null;
  death: string;
  /** The battle he died in or after; null for a death set by hand. */
  battle: { id: number; number: number | null } | null;
  battles_fought: number;
  taken_out: number;
  killed: string[];
  advances: string[];
  injuries: string[];
  /** The accolades he earned, gold first (apps/accolades). */
  accolades?: UnitAccolade[];
};

export type WarbandFallen = { fallen: FallenUnit[] };
