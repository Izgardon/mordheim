import type { PostbattleRenderableRow } from "@/features/battles/components/postbattle/postbattle-utils";
import type { BattlePostbattleState } from "@/features/battles/types/battle-types";

import { madnessSplit, withMadnessRoll } from "./aftermath-madness";
import RollCard from "./RollCard";

/**
 * Madness's follow-up on the Injuries step: a D6, rolled or typed, whose special (the server's
 * split) he gains at Next; it says it needs the roll until the D6 is in, with Undo.
 */
export default function MadnessRollCard({
  row,
  draft,
  isMobile,
  onChange,
}: {
  row: PostbattleRenderableRow;
  draft: BattlePostbattleState;
  isMobile: boolean;
  onChange: (next: BattlePostbattleState) => void;
}) {
  const roll = row.seriousInjuryRolls[row.seriousInjuryRolls.length - 1];
  const madness = roll?.madness;
  return (
    <RollCard
      title={`${row.unitName}'s madness`}
      subtitle={`D6 · ${madnessSplit(roll)}`}
      danger={Boolean(madness)}
      isMobile={isMobile}
      rolled={
        madness
          ? {
              faces: madness.rolls,
              result: madness.special ?? "Check the chart",
              good: false,
              onUndo: () => onChange(withMadnessRoll(draft, row.unitKey, null)),
            }
          : null
      }
      dice="D6"
      onFaces={([face]) => onChange(withMadnessRoll(draft, row.unitKey, face))}
    >
      {madness ? null : (
        <p className="m-0 basis-full text-[13px] font-semibold text-ink">Needs a D6</p>
      )}
    </RollCard>
  );
}
