import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { getErrorMessage } from "@/lib/get-error-message";

import { warbandBattleQuery } from "../../api/warband-queries";

const LABEL = "text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground";

/**
 * One battle opened on the warband's Battles tab (William, 29 Nov 2026: "your own battle
 * notes/unit notes from battles can live here"): the battle notes its player wrote, which only he
 * reads, then the notes written on each unit during it, by name; and the way to the battle's
 * whole record on the All battles page. Read when the row opens.
 */
export default function BattleNotes({
  campaignId,
  warbandId,
  battleId,
}: {
  campaignId: number;
  warbandId: number;
  battleId: number;
}) {
  const battle = useQuery(warbandBattleQuery(campaignId, warbandId, battleId));
  const whole = (
    <Link
      to={`/campaigns/${campaignId}/battles?battle=${battleId}`}
      className="self-start text-[13px] font-semibold text-accent-text"
    >
      The whole battle
    </Link>
  );
  if (battle.isPending)
    return <p className="m-0 text-[13px] text-muted-foreground">Reading the battle…</p>;
  if (battle.error)
    return <p className="m-0 text-[13px] text-danger">{getErrorMessage(battle.error)}</p>;
  const { battle_notes: notes, unit_notes: units } = battle.data;
  return (
    <div className="flex flex-col gap-3">
      {notes ? (
        <section aria-label="Your battle notes" className="flex flex-col gap-1">
          <span className={LABEL}>Your battle notes</span>
          <p className="m-0 whitespace-pre-wrap text-[13px] text-ink">{notes}</p>
        </section>
      ) : null}
      {units.length ? (
        <section aria-label="Unit notes" className="flex flex-col gap-1">
          <span className={LABEL}>Unit notes</span>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {units.map((unit) => (
              <li key={unit.key} className="text-[13px] text-ink">
                <span className="font-semibold text-head">{unit.name}</span>:{" "}
                <span className="whitespace-pre-wrap">{unit.notes}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {notes || units.length ? null : (
        <p className="m-0 text-[13px] text-muted-foreground">No notes written in this battle.</p>
      )}
      {whole}
    </div>
  );
}
