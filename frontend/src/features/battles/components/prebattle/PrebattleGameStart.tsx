import { Card } from "@/components/ui/card";
import HappeningCard from "@/features/battles/components/battle/HappeningCard";
import type { GameStartCharts } from "@/features/battles/hooks/useGameStartCharts";

/**
 * The game's own charts in the pre-battle (William, 10 Dec 2026: "can we move start of the game
 * rolls like weather into the pre battle"): each rolled or typed as the Random happenings sheet
 * does, and the latest roll on it by anyone in the battle with the result it lands on. Nothing
 * when the campaign has none.
 */
export default function PrebattleGameStart({
  charts,
  canAct,
}: {
  charts: GameStartCharts;
  canAct: boolean;
}) {
  const { list, rolling, roll } = charts;
  if (list.length === 0) return null;
  return (
    <Card as="section" aria-labelledby="game-start-h" className="flex flex-col gap-3 p-4">
      <h2 id="game-start-h" className="m-0 font-display text-lg font-semibold text-head">
        Start of the game
      </h2>
      {list.map((entry) => (
        <HappeningCard
          key={entry.chart.id}
          entry={entry}
          canAct={canAct}
          rolling={rolling === entry.chart.id}
          onRoll={(faces) => void roll(entry.chart.id, faces)}
        />
      ))}
    </Card>
  );
}
