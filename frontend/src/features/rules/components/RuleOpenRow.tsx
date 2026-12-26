import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import { ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { ReferenceRow } from "@/features/reference/ReferenceList";
import { cn } from "@/lib/utils";

/**
 * A row on the Campaign rules page. On the web it opens in place, as the reference lists' rows do
 * (William, 24 Dec 2026: "on web can campaign rules open as an expand within the table rather than
 * a modal"); a phone's opens its modal (William, 19 Nov 2026), so it is a plain button with the
 * chevron pointing on, not a disclosure.
 */
export default function RuleOpenRow({
  id,
  name,
  sub,
  open,
  onOpen,
  onToggle,
  children,
}: {
  /** The row's key in `?open=`. */
  id: string;
  name: string;
  /** The line under the heading: "3 rules", "D66 · 32 results". */
  sub?: string;
  open: boolean;
  /** Opens the row's modal, where there is no `onToggle`. */
  onOpen: () => void;
  /** The web's: opens and shuts the row in place. */
  onToggle?: () => void;
  /** What a row open in place shows. */
  children: ReactNode;
}) {
  if (onToggle) {
    return (
      <ReferenceRow
        id={id}
        open={open}
        onToggle={onToggle}
        name={name}
        sub={sub || undefined}
        cells={[]}
      >
        <div className="border-t border-accent-line bg-panel px-6 py-5">{children}</div>
      </ReferenceRow>
    );
  }
  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full items-center gap-3 bg-transparent px-3 py-2 text-left hover:bg-raised"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className={cn("text-[15px]", ENTRY_TITLE)}>{name}</span>
          {sub ? <span className={cn("text-[13px]", ENTRY_SUB)}>{sub}</span> : null}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}
