/**
 * One of the warband's dead as the Hall of the Fallen remembers him (`GET warbands/<id>/fallen/`):
 * a hero, a hired sword, or a henchman as himself with his group. Every line is the server's:
 * `death` ("Slain by Grukk (Ogre) of The Green Tide at Battle 7, Skirmish."), his advances (a
 * henchman's are his group's) and the names of those he killed.
 */
export type FallenUnit = {
  /** His key in a battle ("hero:12", "henchman:88"). */
  key: string;
  kind: "hero" | "hireling" | "henchman";
  id: number;
  name: string;
  type: string;
  /** A henchman's group; null for a hero or hired sword. */
  group: { id: number; name: string } | null;
  xp: number;
  died_at: string | null;
  death: string;
  /** The battle he died in or after; null for a death set by hand. */
  battle: { id: number; number: number | null; scenario: string } | null;
  battles_fought: number;
  taken_out: number;
  killed: string[];
  advances: string[];
  injuries: string[];
};

export type WarbandFallen = { fallen: FallenUnit[] };
