import type { PairingGame, Pairings, PairingWarband } from "../../api/pairings";

/** A game's warbands as the server listed them (yours first), each from the warbands list. */
export function gameWarbands(pairings: Pairings, game: PairingGame): PairingWarband[] {
  const byId = new Map(pairings.warbands.map((warband) => [warband.warband_id, warband]));
  return game.warband_ids
    .map((id) => byId.get(id))
    .filter((warband): warband is PairingWarband => Boolean(warband));
}

/** Whether you play in it, so Start a battle can take it (you start only your own battle). */
export const isYours = (pairings: Pairings, game: PairingGame) =>
  pairings.you !== null && game.warband_ids.includes(pairings.you);

/**
 * What picking a game does to Start a battle's players: the opponents who can be invited, and the
 * server's words on each who can't (he is fighting a battle: one battle at a time).
 */
export function pickGame(pairings: Pairings, game: PairingGame) {
  const opponents = gameWarbands(pairings, game).filter(
    (warband) => warband.warband_id !== pairings.you
  );
  return {
    invite: opponents.filter((warband) => warband.can_invite).map((warband) => warband.user_id),
    refused: opponents
      .filter((warband) => !warband.can_invite)
      .map((warband) => [warband.player, ...warband.lines.slice(-1)].join(" · ")),
  };
}

/**
 * Whether picking it brings anyone in: a game whose every opponent is fighting a battle reads
 * greyed, still clickable, and says why as Pick does (the app's rule for what isn't allowed now).
 */
export function anyoneInvitable(pairings: Pairings, game: PairingGame) {
  return pickGame(pairings, game).invite.length > 0;
}
