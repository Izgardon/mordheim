import UnitAdvances from "./UnitAdvances";
import UnitOutOfActions from "./UnitOutOfActions";
import { isGroup, type RosterUnit } from "./unit-view";

/**
 * An open card's record: how many he has taken out of action and the advances he took. A henchmen
 * group's out of actions sit on each member's line in the members list (William, 22 Nov 2026); its
 * advances are the group's, here. Anyone else's sit on the row under his head and open from the
 * card's left.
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
  const align = isGroup(entry) ? "end" : "start";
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
