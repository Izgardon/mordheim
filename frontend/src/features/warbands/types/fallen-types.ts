import type { Unit } from "./units";

/**
 * One of the warband's dead as the Hall of the Fallen remembers him (`GET warbands/<id>/fallen/`):
 * a hero, a hired sword or a dramatis persona, never a henchman, with his card as it stood when he
 * died (`unit`, the roster's payload) and how he died in the server's words ("Slain by Grukk
 * (Ogre) of The Green Tide at Battle 7.").
 */
export type FallenUnit = {
  /** His key in a battle ("hero:12", "hireling:4"). */
  key: string;
  died_at: string | null;
  death: string;
  /** The battle he died in or after; null for a death set by hand. */
  battle: { id: number; number: number | null } | null;
  battles_fought: number;
} & ({ kind: "hero"; unit: Unit<"hero"> } | { kind: "hireling"; unit: Unit<"hireling"> });

export type WarbandFallen = { warband: { id: number; name: string }; fallen: FallenUnit[] };
