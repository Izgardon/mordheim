import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { Bone, SkeletonPage } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import {
  usePairings,
  type PairingGame,
  type Pairings,
  type PairingWarband,
} from "../../api/pairings";
import { anyoneInvitable, gameWarbands, isYours } from "./pairings-view";

const HEADING = "m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-accent-text";

/** One warband of a game: player and warband, rating, and the server's lines, warned when he waits. */
function WarbandLine({ warband }: { warband: PairingWarband }) {
  const tone = !warband.can_invite
    ? "text-danger"
    : !warband.ready
      ? "text-accent-text"
      : "text-text2";
  return (
    <li className={cn("flex flex-col", !warband.ready && "opacity-70")}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-bold text-ink">
          {warband.player} · {warband.warband}
        </span>
        <span className="shrink-0 text-xs tabular-nums text-text2">{warband.rating}</span>
      </span>
      {warband.lines.length ? (
        <span className={cn("text-xs", tone)}>{warband.lines.join(" · ")}</span>
      ) : null}
    </li>
  );
}

/** A suggested game: its warbands (yours left out of your own list), its lines and Pick. */
function GameCard({
  pairings,
  game,
  hideYou,
  onPick,
}: {
  pairings: Pairings;
  game: PairingGame;
  hideYou: boolean;
  onPick: (game: PairingGame) => void;
}) {
  const warbands = gameWarbands(pairings, game).filter(
    (warband) => !hideYou || warband.warband_id !== pairings.you
  );
  const yours = isYours(pairings, game);
  const players = game.warband_ids.length;
  return (
    <div
      className={cn(
        "flex flex-col gap-2 border px-3 py-2.5",
        yours && !hideYou ? "border-accent-line bg-accent-soft" : "border-border bg-surface"
      )}
    >
      {players > 2 ? (
        <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-text2">
          {players} players
        </span>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {warbands.map((warband) => (
          <WarbandLine key={warband.warband_id} warband={warband} />
        ))}
      </ul>
      <div className="flex items-end justify-between gap-3">
        <span className="text-xs text-text2">{game.lines.join(" · ")}</span>
        {yours ? (
          <Button
            size="sm"
            variant="secondary"
            // nobody in it can be invited: greyed, still clickable, and Pick says why
            className={cn("shrink-0", !anyoneInvitable(pairings, game) && "opacity-50")}
            onClick={() => onPick(game)}
          >
            Pick
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function PairingsBones() {
  return (
    <SkeletonPage label="Loading who plays whom" className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Bone key={index} className="h-16" />
      ))}
    </SkeletonPage>
  );
}

function PairingsBody({
  campaignId,
  onPick,
}: {
  campaignId: number;
  onPick: (pairings: Pairings, game: PairingGame) => void;
}) {
  const query = usePairings(campaignId, true);
  if (query.isPending) return <PairingsBones />;
  if (query.isError) {
    return (
      <ErrorState
        message={getErrorMessage(query.error, "Couldn't load who plays whom.")}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const pairings = query.data;
  const pick = (game: PairingGame) => onPick(pairings, game);
  return (
    <div className="flex flex-col gap-5">
      {pairings.yours.length ? (
        <section className="flex flex-col gap-2" aria-label="Your games">
          <h3 className={HEADING}>Your games</h3>
          {pairings.yours.map((game) => (
            <GameCard
              key={game.warband_ids.join("-")}
              pairings={pairings}
              game={game}
              hideYou
              onPick={pick}
            />
          ))}
        </section>
      ) : null}
      {pairings.round.length ? (
        <section className="flex flex-col gap-2" aria-label="A full round">
          <h3 className={HEADING}>A full round</h3>
          {pairings.round.map((game) => (
            <GameCard
              key={game.warband_ids.join("-")}
              pairings={pairings}
              game={game}
              hideYou={false}
              onPick={pick}
            />
          ))}
        </section>
      ) : (
        <p className="m-0 text-sm text-text2">Nobody to play yet.</p>
      )}
    </div>
  );
}

/**
 * Who plays whom (William, 3 Dec 2026: "Who plays who could be good as a button/view in the battle
 * modal when initiating one. It should take everyone into account and consider multiplayer battles
 * as well."): the server's suggested games for the whole campaign, your best first, then a full
 * round. A modal over Start a battle on the web, a bottom sheet on a phone; Pick fills its players.
 */
export default function PairingsSheet({
  campaignId,
  open,
  onOpenChange,
  onPick,
}: {
  campaignId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (pairings: Pairings, game: PairingGame) => void;
}) {
  return (
    <ModalSheet
      open={open}
      onOpenChange={onOpenChange}
      kicker="Start a battle"
      title="Who plays whom"
      className="max-w-[600px]"
      closeButton
    >
      {open ? <PairingsBody campaignId={campaignId} onPick={onPick} /> : null}
    </ModalSheet>
  );
}
