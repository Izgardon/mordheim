import { Fragment, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { PrebattleUnit } from "@/features/battles/components/prebattle/prebattle-types";
import type { SideRoundMarks } from "@/features/battles/hooks/useRoundMarks";
import { titleCase } from "@/lib/title-case";
import { cn } from "@/lib/utils";

import {
  allViews,
  battleSectionLabel,
  canScore,
  distinctType,
  type BattleSections,
  type BattleUnitView,
} from "./battle-units";
import GroupCard from "./GroupCard";
import { useStrikeFalling } from "./strikes/strike-context";
import UnitCard from "./UnitCard";
import type { GearTab } from "./UnitCardParts";
import { useRecentStatus } from "./use-recent-status";

const TYPE_SUFFIX: Record<string, string> = {
  hireling: "hired sword",
  pet: "animal",
  custom: "temporary",
};

/**
 * What the cards of a warband's side may do. Left out for another warband's: its units show
 * everything yours do and nothing changes them (William, 12 Nov 2026).
 */
export type WarbandUnitActions = {
  canAct: boolean;
  savingKeys: Record<string, boolean>;
  onKill: (name: string, models: BattleUnitView[]) => void;
  onStatus: (view: BattleUnitView) => void;
  onWounds: (unit: PrebattleUnit, delta: number) => void;
  onDismount: (unitKey: string, dismounted: boolean) => void;
  onNote: (view: BattleUnitView, name?: string) => void;
  onAdd: () => void;
};

/**
 * One warband's units in the fight: its heroes, hired swords, animals, henchmen groups and
 * temporary units as cards under a heading each (William, 12 Nov 2026: sectioned "by unit type"),
 * and Add a unit at the end of your own. An empty section has no heading.
 *
 * A model whose status has just changed is marked for a moment, whoever changed it
 * (`useRecentStatus`), and one the new round stood up or knocked down wears its chip for the
 * round (`roundMarks`).
 */
export default function WarbandUnits({
  sections,
  isMobile,
  onOpen,
  actions,
  roundMarks,
}: {
  sections: BattleSections;
  isMobile: boolean;
  onOpen: (unit: PrebattleUnit, tab: GearTab) => void;
  actions?: WarbandUnitActions;
  roundMarks?: SideRoundMarks;
}) {
  const recent = useRecentStatus(
    allViews(sections).map((view) => [view.unit.key, view.status] as const)
  );
  const falling = useStrikeFalling();
  const markOf = (view: BattleUnitView) => {
    const mark = roundMarks?.of(view.unit.key, view.status);
    return mark ? { mark, onDismiss: () => roundMarks?.dismiss(view.unit.key) } : null;
  };
  const card = (view: BattleUnitView) => (
    <UnitCard
      key={view.unit.key}
      view={view}
      recent={recent.has(view.unit.key)}
      roundMark={markOf(view)}
      strikeKey={roundMarks?.key(view.unit.key)}
      falling={falling.has(roundMarks?.key(view.unit.key) ?? "")}
      typeLine={titleCase(
        [distinctType(view.unit), TYPE_SUFFIX[view.unit.kind]].filter(Boolean).join(" · ")
      )}
      onOpen={(tab) => onOpen(view.unit, tab)}
      actions={
        actions && {
          canAct: actions.canAct,
          saving: Boolean(actions.savingKeys[view.unit.key]),
          onKill: canScore(view.unit)
            ? () => actions.onKill(view.unit.displayName, [view])
            : undefined,
          onCycle: () => actions.onStatus(view),
          onWounds: (delta) => actions.onWounds(view.unit, delta),
          onDismount: (dismounted) => actions.onDismount(view.unit.key, dismounted),
          onNote: () => actions.onNote(view),
        }
      }
    />
  );
  const groups: { kind: PrebattleUnit["kind"]; cards: ReactNode[] }[] = [
    { kind: "hero", cards: sections.heroes.map(card) },
    {
      kind: "henchman",
      cards: sections.groups.map((entry) => (
        <GroupCard
          key={entry.group.id}
          entry={entry}
          recentKeys={recent}
          roundMarks={roundMarks}
          onOpen={(tab) => onOpen(entry.members[0].unit, tab)}
          actions={
            actions && {
              canAct: actions.canAct,
              savingKeys: actions.savingKeys,
              onKill: () => actions.onKill(entry.group.name, entry.members),
              onCycle: (key) => {
                const member = entry.members.find((candidate) => candidate.unit.key === key);
                if (member) actions.onStatus(member);
              },
              onWounds: (key, delta) => {
                const member = entry.members.find((candidate) => candidate.unit.key === key);
                if (member) actions.onWounds(member.unit, delta);
              },
              onNote: (key) => {
                const member = entry.members.find((candidate) => candidate.unit.key === key);
                if (member) actions.onNote(member, entry.group.name);
              },
            }
          }
        />
      )),
    },
    // after the henchmen, as the warband page and the pickers order them (William, 25 Nov 2026)
    { kind: "hireling", cards: sections.swords.map(card) },
    { kind: "pet", cards: sections.pets.map(card) },
    { kind: "custom", cards: sections.temporary.map(card) },
  ];
  return (
    <div
      className={cn(
        "grid gap-2.5",
        isMobile ? "" : "grid-cols-[repeat(auto-fill,minmax(320px,1fr))]"
      )}
    >
      {groups
        .filter((section) => section.cards.length > 0)
        .map((section) => (
          <Fragment key={section.kind}>
            <h2
              data-jump-section={section.kind}
              className="col-span-full m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-brass"
            >
              {battleSectionLabel({ kind: section.kind })}
            </h2>
            {section.cards}
          </Fragment>
        ))}
      {actions?.canAct ? (
        <Button
          variant="dashed"
          size="fit"
          onClick={actions.onAdd}
          className="col-span-full min-h-12 text-[13px]"
        >
          Add a unit
        </Button>
      ) : null}
    </div>
  );
}
