import type { Happenings } from "@/features/battles/hooks/useHappenings";

import HappeningCard from "./HappeningCard";
import HappeningsBar, { latestRoll, rollLanded } from "./HappeningsBar";

/**
 * Random happenings in battle (William, 2 Dec 2026): a slim bar over the feed while the campaign
 * has charts rolled each turn, saying when one is due (not rolled by you this round), in the
 * ember's attention trim while one is (William, 6 Dec 2026), and the sheet it opens with each
 * chart's roll and results. The game's own charts (the weather) are the pre-battle's (William,
 * 10 Dec 2026: "then random happenings can be just that so that modal doesnt get clogged"). Rolls
 * go to every player's feed; nothing is applied to a unit.
 */
export default function BattleHappenings({
  happenings,
  round,
  canAct,
}: {
  happenings: Happenings;
  round: number;
  canAct: boolean;
}) {
  const { list, due, rolling, roll } = happenings;
  if (list.length === 0) return null;
  const toRoll = canAct && due > 0;
  const latest = latestRoll(list);
  return (
    <HappeningsBar
      label="Random happenings"
      note={toRoll ? `Roll for round ${round}` : latest ? rollLanded(latest) : null}
      attention={toRoll}
      kicker="Random happenings"
      title={`Round ${round}`}
    >
      {list.map((entry) => (
        <HappeningCard
          key={entry.chart.id}
          entry={entry}
          round={round}
          canAct={canAct}
          rolling={rolling === entry.chart.id}
          onRoll={(faces) => void roll(entry.chart.id, faces)}
        />
      ))}
    </HappeningsBar>
  );
}
