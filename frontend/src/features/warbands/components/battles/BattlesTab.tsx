import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";

import { battleNumberLabel } from "@/features/battles/utils/battle-number";
import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import { warbandBattlesQuery } from "../../api/warband-queries";
import type { WarbandRecordBattle } from "../../types/warband-types";
import { formatDate } from "@/lib/dates";
import { RESULT_LABEL, RESULT_TONE, opponentsLine } from "../header/header-windows";
import BattleNotes from "./BattleNotes";
import Rivals from "./Rivals";

/** A row, a button or a link: the button takes back the body's x-height lift it drops, so both read alike. */
const ROW =
  "grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5 text-left [font-size-adjust:var(--text-adjust)]";

/** A battle's line: its number and scenario, whom it fought and when, then how it went. */
function BattleLine({ battle }: { battle: WarbandRecordBattle }) {
  const title = [battleNumberLabel(battle.number), battle.scenario].filter(Boolean).join(" · ");
  return (
    <>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold text-ink">{title || "Battle"}</span>
        <span className="truncate text-xs text-muted-foreground">
          {[
            battle.opponents.length ? `Against ${opponentsLine(battle)}` : "",
            formatDate(battle.date),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className={cn("text-sm font-bold", RESULT_TONE[battle.result])}>
        {RESULT_LABEL[battle.result]}
      </span>
    </>
  );
}

/**
 * The warband page's Battles tab (William, 29 Nov 2026: "a new Battles tab in warband page that
 * just show your battles"): every battle it fought, newest first. Whoever may edit the warband
 * (the server's `can_read_notes`) opens one to its notes in place; anyone else goes to its record
 * on the All battles page. Its rivals head it (`Rivals`).
 */
export default function BattlesTab({
  campaignId,
  warbandId,
}: {
  campaignId: number;
  warbandId: number;
}) {
  const list = useQuery(warbandBattlesQuery(campaignId, warbandId));
  const [open, setOpen] = useState<number | null>(null);
  if (list.isPending)
    return <p className="m-0 text-sm text-muted-foreground">Reading the battles…</p>;
  if (list.error) return <p className="m-0 text-sm text-danger">{getErrorMessage(list.error)}</p>;
  const { battles, can_read_notes: canRead, rivals } = list.data;
  if (!battles.length)
    return <p className="m-0 text-sm text-muted-foreground">No battles fought yet.</p>;
  return (
    <div className="flex flex-col gap-4">
      <Rivals campaignId={campaignId} rivals={rivals} />
      <ul aria-label="Battles" className="m-0 flex list-none flex-col border-b border-line p-0">
        {battles.map((battle) => {
          const shown = open === battle.id;
          const Chevron = canRead ? ChevronDown : ChevronRight;
          const chevron = (
            <Chevron
              aria-hidden="true"
              className={cn(
                "h-4 w-4 text-muted-foreground transition-transform",
                shown && "rotate-180"
              )}
            />
          );
          return (
            <li key={battle.id} className="flex flex-col border-t border-line">
              {canRead ? (
                <button
                  type="button"
                  aria-expanded={shown}
                  className={cn(ROW, "hover:bg-raised")}
                  onClick={() => setOpen(shown ? null : battle.id)}
                >
                  <BattleLine battle={battle} />
                  {chevron}
                </button>
              ) : (
                <Link
                  to={`/campaigns/${campaignId}/battles?battle=${battle.id}`}
                  className={cn(ROW, "hover:bg-raised")}
                >
                  <BattleLine battle={battle} />
                  {chevron}
                </Link>
              )}
              {shown ? (
                <div className="pb-3.5 pl-3">
                  <BattleNotes campaignId={campaignId} warbandId={warbandId} battleId={battle.id} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
