import type {
  ParticipantRoster,
  PrebattleUnit,
} from "@/features/battles/components/prebattle/prebattle-types";
import { Button } from "@/components/ui/button";
import type { SideRoundMarks } from "@/features/battles/hooks/useRoundMarks";
import type { BattleNeutralGroup } from "@/features/battles/types/battle-types";
import { titleCase } from "@/lib/title-case";

import {
  allViews,
  battleSections,
  nextStatus,
  type UnitStatus,
  type WarbandSide,
} from "./battle-units";
import RoundMarkChip from "./RoundMarkChip";
import { StatusButton, WoundsControl, type GearTab } from "./UnitCardParts";
import WarbandUnits from "./WarbandUnits";

/**
 * Another warband's units (William, 12 Nov 2026): the same cards your own side shows — profile,
 * mount, gear, skills, spells and rules — with no control that changes anything.
 */
export function OtherWarband({
  side,
  roster,
  isMobile,
  onOpen,
  roundMarks,
}: {
  side: WarbandSide;
  roster: ParticipantRoster | undefined;
  isMobile: boolean;
  onOpen: (unit: PrebattleUnit, tab: GearTab) => void;
  roundMarks?: SideRoundMarks;
}) {
  if (!roster) return <p className="m-0 text-sm text-muted-foreground">Reading their roster…</p>;
  const sections = battleSections(side.participant, roster);
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-xs text-muted-foreground">
        {side.participant.user.label}&rsquo;s warband · view only
      </span>
      {allViews(sections).length === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">No units in this battle.</p>
      ) : (
        <WarbandUnits
          sections={sections}
          isMobile={isMobile}
          onOpen={onOpen}
          roundMarks={roundMarks}
        />
      )}
    </div>
  );
}

/**
 * A neutral group (design E): creatures nobody plays, each of its own type. Anyone in the fight
 * tracks each one's status and wounds, adds more (Add a unit), or takes the group away; they can
 * be kill victims.
 */
export function NeutralGroupUnits({
  group,
  canAct,
  onCycle,
  onWounds,
  onAdd,
  onRemove,
  roundMarks,
}: {
  group: BattleNeutralGroup;
  canAct: boolean;
  onCycle: (key: string, next: UnitStatus) => void;
  onWounds: (key: string, wounds: number) => void;
  onAdd: () => void;
  onRemove: () => void;
  roundMarks?: SideRoundMarks;
}) {
  return (
    <div className="flex flex-col gap-2">
      {canAct ? (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={onRemove}
            className="min-h-10 px-3 text-xs font-bold text-danger"
          >
            Remove group
          </button>
          <Button variant="dashed" size="fit" onClick={onAdd} className="min-h-10 px-3 text-xs">
            Add a unit
          </Button>
        </div>
      ) : null}
      {group.creatures.map((creature) => {
        const mark = roundMarks?.of(creature.key, creature.status);
        return (
          <div
            key={creature.key}
            data-strike-card={roundMarks?.key(creature.key)}
            className="flex flex-col gap-2 border border-border bg-surface px-3 py-2.5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[15px] font-semibold text-head">
                {creature.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {titleCase(creature.creature_type)}
              </span>
            </div>
            {mark ? (
              <RoundMarkChip
                mark={mark}
                name={creature.name}
                onDismiss={() => roundMarks?.dismiss(creature.key)}
              />
            ) : null}
            <div className="flex items-center gap-1.5">
              <StatusButton
                name={creature.name}
                status={creature.status}
                disabled={!canAct}
                onClick={() => onCycle(creature.key, nextStatus(creature.status))}
              />
              <WoundsControl
                name={creature.name}
                wounds={creature.wounds}
                max={Math.max(creature.max_wounds || 1, creature.wounds)}
                disabled={!canAct || creature.status === "out_of_action"}
                onChange={(delta) => onWounds(creature.key, creature.wounds + delta)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
