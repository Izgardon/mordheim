import { Card } from "@/components/ui/card";
import { ChipLabel } from "@/components/ui/chip";
import type { PrebattlePage } from "@/features/battles/hooks/usePrebattlePage";
import { participantProgress } from "@/features/battles/utils/participant-progress";
import { cn } from "@/lib/utils";

const TONE = { waiting: "accent", done: "good", left: "danger" } as const;

/**
 * Everyone in the pre-battle: each warband with its player, rating, units and state; a tap shows its
 * units. Another player's pick is saved with his Ready, so his has no count before it.
 */
export default function PrebattleEveryone({
  page,
  picked,
}: {
  page: Pick<PrebattlePage, "battle" | "selection" | "ratings">;
  /** Your own units ticked, while you may still change them. */
  picked?: number;
}) {
  const { selection, ratings } = page;
  const { battle, participants } = page.battle.battleState;
  const me = selection.currentParticipant;
  const readyCount = participants.filter((entry) => entry.status === "ready").length;
  const counted = participants.filter(
    (entry) => entry.status !== "declined" && entry.status !== "canceled_prebattle"
  ).length;

  return (
    <Card as="section" aria-labelledby="everyone-h" className="flex flex-col p-4">
      <div className="flex items-baseline justify-between pb-1">
        <h2 id="everyone-h" className="m-0 font-display text-lg font-semibold text-head">
          Everyone
        </h2>
        <span className="text-xs text-muted-foreground">
          {readyCount} of {counted} ready
        </span>
      </div>
      <ul className="m-0 list-none p-0">
        {participants.map((entry) => {
          const progress = participantProgress(entry, battle.status);
          const rating = ratings.statusRatingByUserId[entry.user.id];
          const selected = selection.selectedParticipant?.id === entry.id;
          const saved = entry.selected_unit_keys_json.length;
          const units = entry.id === me?.id ? (picked ?? saved) : saved;
          return (
            <li key={entry.id} className="border-t border-line">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => selection.setSelectedParticipantUserId(entry.user.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-1 py-2.5 text-left",
                  selected && "bg-accent-soft"
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-display text-[15px] font-semibold text-head">
                    {entry.warband.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {entry.user.id === me?.user.id ? "You" : entry.user.label}
                    {rating !== null && rating !== undefined ? ` · rating ${rating}` : ""}
                    {units ? ` · ${units} unit${units === 1 ? "" : "s"}` : ""}
                  </span>
                </span>
                <ChipLabel tone={TONE[progress.tone]} className="shrink-0 whitespace-nowrap">
                  {progress.label}
                </ChipLabel>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
