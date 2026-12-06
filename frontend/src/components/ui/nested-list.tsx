import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { cn } from "@/lib/utils";

/*
 * The children of an open row (William, 6 Dec 2026, of the Marketplace's locations: "We need to
 * think about how we style items within an expanded item as this isn't very clear that these are
 * children of the Marketplace"): a recessed well inside the parent, never a second plate, with a
 * brass thread down its left side and a tick from it to each child, a step smaller than the
 * parent, hairlines between them. The parent's open band runs down beside it, so where the parent
 * ends is plain. An opened child's content sits one step further in, on a thread of its own.
 */

/**
 * A child's name: a step down from its parent's 16 px, the entry title's ivory in the book serif at
 * its own size (as a row's name in its button is), a heading too (never the carved capitals every
 * heading otherwise takes).
 */
export const NESTED_NAME = cn(
  "font-sans text-[15px] leading-snug tracking-normal [font-size-adjust:none]",
  ENTRY_TITLE
);

/** The line under a child's name: 13 px of the brass italic. */
export const NESTED_SUB = cn("text-[13px] leading-snug [font-size-adjust:none]", ENTRY_SUB);

/**
 * Each child: a hairline above it (none on the first) and the tick from the thread to its name,
 * level with the name's middle (a row's 16 px down, an item's 20).
 */
const CHILD =
  "relative scroll-mt-24 border-t border-line first:border-t-0 before:absolute before:left-0 before:h-px before:w-2.5 before:bg-brass-dim min-[960px]:before:w-3.5";

/** An open (or linked) child: a faint warm ground, its tick brighter. */
const CHILD_ON = "bg-[rgba(184,138,78,0.05)] before:bg-brass-hi";

/** A child's side padding: in past the tick on the left. */
const CHILD_PAD = "pl-4 pr-2.5 min-[960px]:pl-6 min-[960px]:pr-4";

/**
 * The well that holds an open row's children: inset from the parent's edges, darker than the open
 * parent, recessed, with the brass thread the ticks hang from.
 */
export function NestedList({
  children,
  label,
  className,
  testId,
}: {
  children: ReactNode;
  /** Its name for a screen reader ("Marketplace locations"). */
  label?: string;
  className?: string;
  testId?: string;
}) {
  return (
    <ul
      data-nested=""
      data-testid={testId}
      aria-label={label}
      className={cn(
        "m-0 ml-1 list-none border-l border-brass-dim bg-page p-0 shadow-well min-[960px]:ml-2",
        className
      )}
    >
      {children}
    </ul>
  );
}

/**
 * A child that only reads (a skill, a fighter, a plot): its own content, ticked from the thread (a
 * one-line child of its own height moves the tick with `className`, "before:top-[22px]").
 */
export function NestedItem({
  children,
  id,
  on = false,
  className,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  id?: string;
  /** Picked out: the one a link landed on. */
  on?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <li
      id={id}
      aria-label={ariaLabel}
      className={cn(CHILD, CHILD_PAD, "py-2.5 before:top-5", on && CHILD_ON, className)}
    >
      {children}
    </li>
  );
}

/** A child that opens in place: its name and line, a small chevron, its content a step further in. */
export function NestedRow({
  id,
  open,
  onToggle,
  name,
  sub,
  children,
}: {
  /** The DOM id Search everything's links scroll to. */
  id?: string;
  open: boolean;
  onToggle: () => void;
  name: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li id={id} className={cn(CHILD, "before:top-4", open && CHILD_ON)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "flex min-h-11 w-full min-w-0 items-center gap-2.5 bg-transparent py-1.5 text-left hover:bg-[rgba(184,138,78,0.06)]",
          CHILD_PAD
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={NESTED_NAME}>{name}</span>
          {sub ? <span className={NESTED_SUB}>{sub}</span> : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && children ? (
        <div
          data-nested-open=""
          className="mb-3 ml-4 mr-2.5 border-l border-brass-deep pl-3 min-[960px]:ml-6 min-[960px]:mr-4 min-[960px]:pl-4"
        >
          {children}
        </div>
      ) : null}
    </li>
  );
}
