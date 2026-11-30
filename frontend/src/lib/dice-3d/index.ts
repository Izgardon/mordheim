import { dice3dEnabled } from "./settings";
import type { ShownRoll } from "./plan";

export type { ShownRoll } from "./plan";

/**
 * Dice on the screen (docs/plans/dice.md): `showRoll` throws a roll's dice over the page, landing on
 * the values we already have (rolled by `lib/dice`, typed in from the table, or another player's),
 * then reads the result out large and fades. The numbers on the page never wait for it: the dice are
 * decoration. Nothing here is in the entry bundle: the stage loads on the first roll, and the WebGL
 * dice (pollyroll) only where the device can draw them. Off on this device (Account → Appearance),
 * nothing is downloaded.
 */
let stage: Promise<typeof import("./stage")> | null = null;
let ownColour: string | null = null;

/** The signed-in player's dice colour (his warband's), for rolls that name none. */
export function setOwnDiceColour(colour: string | null | undefined) {
  ownColour = colour ?? null;
}

export function showRoll(roll: ShownRoll) {
  if (!dice3dEnabled() || typeof window === "undefined") return;
  stage ??= import("./stage");
  const colour = roll.colour === undefined ? ownColour : roll.colour;
  void stage
    .then((loaded) => loaded.show({ ...roll, colour }))
    .catch(() => {
      stage = null; // offline before the chunk was kept: the numbers on the page are the roll
    });
}
