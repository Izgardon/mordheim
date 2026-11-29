import { receivedLine } from "@/features/battles/components/aftermath/aftermath-locks";
import ExplorePlaceCard from "@/features/battles/components/aftermath/ExplorePlaceCard";
import { getSelectedExplorationDiceValues } from "@/features/battles/components/postbattle/postbattle-utils";
import type { ExplorationChart } from "@/features/exploration/types/exploration-types";
import { placesFound, type FoundPlace } from "@/features/exploration/utils/places-found";

import type { CampState } from "./camp-types";

/**
 * What Explore found, kept on the warband page after the aftermath (William, 29 Nov 2026: "the
 * exploration result that they might need to refer back to"): the dice, what went to the
 * warband, and each place found with its text and Read and roll.
 */
export default function ExplorationResult({
  camp,
  chart,
  onReadAndRoll,
}: {
  camp: CampState;
  chart?: ExplorationChart;
  onReadAndRoll: (found: FoundPlace) => void;
}) {
  const { exploration } = camp.postgame.explore;
  if (!camp.postgame.locks.explore || !exploration) return null;
  const dice = getSelectedExplorationDiceValues(exploration);
  const items = camp.draft.finds.items.map((item) => item.name).filter(Boolean);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Exploration dice">
        {dice.map((face, index) => (
          <span
            key={index}
            className="flex h-8 w-8 items-center justify-center border border-strong bg-page font-mono text-sm font-bold text-ink"
          >
            {face}
          </span>
        ))}
      </div>
      <p className="m-0 text-sm text-ink">
        {receivedLine(camp.postgame.locks.received)}
        {items.length ? `: ${items.join(", ")}` : ""}
      </p>
      {placesFound(chart, dice).map((found) => (
        <ExplorePlaceCard key={found.kicker} found={found} onReadAndRoll={onReadAndRoll} />
      ))}
    </div>
  );
}
