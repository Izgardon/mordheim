import HappeningCard from "@/features/battles/components/battle/HappeningCard";
import HappeningsBar, {
  latestRoll,
  rollLanded,
} from "@/features/battles/components/battle/HappeningsBar";
import type { GameStartCharts } from "@/features/battles/hooks/useGameStartCharts";

/**
 * The game's own charts in the pre-battle (William, 10 Dec 2026: "can we move start of the game
 * rolls like weather into the pre battle"): a bar as Random happenings is in battle (William,
 * 14 Dec 2026: "they should be in a tab just like random happenings are"), in the ember's trim
 * until one is rolled, opening a sheet where each is rolled or typed, with the latest roll by
 * anyone in the battle and the result it lands on. Nothing when the campaign has none.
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
  const due = list.some((entry) => entry.due);
  const latest = latestRoll(list);
  const toRoll = list.length === 1 ? `Roll ${list[0].chart.title}` : "Roll before starting";
  return (
    <HappeningsBar
      label="Start of the game"
      note={due ? (canAct ? toRoll : "Not rolled yet") : latest ? rollLanded(latest) : null}
      attention={due && canAct}
      kicker="Before the battle"
      title="Start of the game"
    >
      {list.map((entry) => (
        <HappeningCard
          key={entry.chart.id}
          entry={entry}
          canAct={canAct}
          rolling={rolling === entry.chart.id}
          onRoll={(faces) => void roll(entry.chart.id, faces)}
        />
      ))}
    </HappeningsBar>
  );
}
