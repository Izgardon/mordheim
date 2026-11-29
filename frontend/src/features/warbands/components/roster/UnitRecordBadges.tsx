import UnitAdvances from "./UnitAdvances";
import UnitOutOfActions from "./UnitOutOfActions";
import { isGroup, type RosterUnit } from "./unit-view";

/**
 * An open card's record: how many he has taken out of action and the advances he took. A henchmen
 * group's out of actions sit on each member's line in the members list (William, 22 Nov 2026); its
 * advances are the group's, here. A hero's popovers open from the card's left, beside his trading
 * action.
 */
export default function UnitRecordBadges({
  campaignId,
  warbandId,
  entry,
}: {
  campaignId: number;
  warbandId: number;
  entry: RosterUnit;
}) {
  const align = entry.kind === "hero" ? "start" : "end";
  return (
    <>
      {isGroup(entry) ? null : (
        <UnitOutOfActions
          campaignId={campaignId}
          warbandId={warbandId}
          entry={entry}
          align={align}
        />
      )}
      <UnitAdvances entry={entry} align={align} />
    </>
  );
}
