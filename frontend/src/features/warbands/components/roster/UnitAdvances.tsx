import { ChevronsUp } from "lucide-react";

import BadgePopover from "./BadgePopover";
import type { RosterUnit } from "./unit-view";

/**
 * The advances he took, in order, on an open card (William, 29 Nov 2026: "only advances and only
 * the advance they took (strength, new skill etc), dont need the dice rolled or battle"): the
 * server's lines, "+1 Strength", "New skill: Step Aside", "Lad's got talent". None, no badge.
 */
export default function UnitAdvances({
  entry,
  align = "end",
}: {
  entry: RosterUnit;
  align?: "start" | "end";
}) {
  const advances = entry.unit.advances ?? [];
  if (!advances.length) return null;
  const name = entry.unit.name;
  return (
    <BadgePopover
      kicker="Advances"
      name={name}
      label={`Advances ${advances.length}: the list`}
      align={align}
      badge={
        <>
          <ChevronsUp className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
          <span className="font-mono">{advances.length}</span>
        </>
      }
    >
      <ol
        aria-label={`Advances of ${name}`}
        className="m-0 flex max-h-72 list-none flex-col overflow-y-auto overscroll-contain p-0"
      >
        {advances.map((advance, index) => (
          <li
            key={`${index}-${advance}`}
            className="border-t border-line py-1.5 text-[13px] text-ink first:border-t-0 first:pt-0"
          >
            {advance}
          </li>
        ))}
      </ol>
    </BadgePopover>
  );
}
