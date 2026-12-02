import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";

import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import { warbandFallenQuery } from "../../api/warband-queries";
import type { FallenUnit } from "../../types/fallen-types";
import FallenMemorial from "./FallenMemorial";

const ROW = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-left";

/**
 * What he was: his type, a henchman's with his group ("Warrior, Black Knives"), or the group alone
 * where its name says his type already ("Zealots of the Flame").
 */
function whatHeWas({ type, group }: FallenUnit) {
  if (!group) return type;
  if (!type || group.name.toLowerCase().includes(type.toLowerCase())) return group.name;
  return `${type}, ${group.name}`;
}

/**
 * The warband page's Fallen tab (William, 2 Dec 2026, the Hall of the Fallen): its dead heroes,
 * hired swords and henchmen, newest death first, each opening his memorial in place. Read only, for
 * any member, as the Battles tab's list is.
 */
export default function FallenTab({
  campaignId,
  warbandId,
}: {
  campaignId: number;
  warbandId: number;
}) {
  const list = useQuery(warbandFallenQuery(campaignId, warbandId));
  const [open, setOpen] = useState<string | null>(null);
  if (list.isPending)
    return <p className="m-0 text-sm text-muted-foreground">Reading the fallen…</p>;
  if (list.error) return <p className="m-0 text-sm text-danger">{getErrorMessage(list.error)}</p>;
  const { fallen } = list.data;
  if (!fallen.length) return <p className="m-0 text-sm text-muted-foreground">None have fallen.</p>;
  return (
    <ul aria-label="The fallen" className="m-0 flex list-none flex-col border-b border-line p-0">
      {fallen.map((unit) => {
        const shown = open === unit.key;
        return (
          <li key={unit.key} className="flex flex-col border-t border-line">
            <button
              type="button"
              aria-expanded={shown}
              className={cn(ROW, "hover:bg-raised")}
              onClick={() => setOpen(shown ? null : unit.key)}
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold text-ink">{unit.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {[whatHeWas(unit), unit.death].filter(Boolean).join(" · ")}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform",
                  shown && "rotate-180"
                )}
              />
            </button>
            {shown ? (
              <div className="pb-3.5 pl-3">
                <FallenMemorial unit={unit} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
