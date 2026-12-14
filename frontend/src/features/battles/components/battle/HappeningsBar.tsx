import { useState, type ReactNode } from "react";
import { ChevronRight, Dices } from "lucide-react";

import { ATTENTION_CHIP } from "@/components/ui/attention";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { cn } from "@/lib/utils";

import type { Happening } from "./happenings";

/** The newest roll on any of the charts, or null before one. */
export function latestRoll(list: Happening[]) {
  return list
    .flatMap((entry) => entry.rolls)
    .reduce<
      Happening["rolls"][number] | null
    >((last, entry) => (last && last.eventId > entry.eventId ? last : entry), null);
}

/** What a roll landed on, in a few words: its row's name, else its result, else the total. */
export const rollLanded = (entry: Happening["rolls"][number]) =>
  entry.row?.name || entry.row?.result || String(entry.roll.total);

/**
 * A slim bar naming a set of charts (Random happenings in battle, Start of the game before it:
 * William, 14 Dec 2026, "they should be in a tab just like random happenings are"), in the ember's
 * attention trim while a roll is due, opening a sheet of the charts.
 */
export default function HappeningsBar({
  label,
  note,
  attention,
  kicker,
  title,
  children,
}: {
  label: string;
  /** The bar's right: what to roll, or what the last roll landed on. */
  note: ReactNode;
  attention: boolean;
  kicker: string;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        data-attention={attention ? "happenings" : undefined}
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 border px-3 text-left text-sm",
          attention ? ATTENTION_CHIP : "border-border bg-bar text-text2"
        )}
      >
        <span className="flex items-center gap-2 font-bold">
          <Dices className="h-4 w-4" aria-hidden="true" /> {label}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-[13px]">
          <span className="truncate">{note}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </span>
      </button>
      <ModalSheet
        open={open}
        onOpenChange={setOpen}
        kicker={kicker}
        title={title}
        className="max-w-[560px]"
      >
        {children}
      </ModalSheet>
    </>
  );
}
