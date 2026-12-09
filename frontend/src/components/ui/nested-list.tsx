import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { Fold } from "@/components/ui/fold";
import { cn } from "@/lib/utils";

/*
 * The children of an open row (William, 6 Dec 2026, of the Marketplace's locations: "We need to
 * think about how we style items within an expanded item as this isn't very clear that these are
 * children of the Marketplace"), set as a tidy printed index inside the parent rather than boxes in
 * boxes (William, 7 Dec 2026, on a 360 px phone: "Regarding dropdowns in dropdowns, it looks a bit
 * untidy now, can we reduce the loss of width between each dropdown and also style the section a
 * bit nicer"). The well runs out to the parent's inner edges, a step darker, with a hairline over
 * it; the parent's open band is its thread, a short brass tick hangs from it to each child, and
 * hairlines part the children. An opened child is lit (its tick bright, a faint warm ground over
 * its head and its content alike) and its content takes the full width under its row, the thread
 * turning down from its tick beside it, so a second level costs no width at all.
 *
 * Its container says how far the well reaches past it: `--nest-l` and `--nest-r`, its side padding
 * (less its open band, which the well sits against). An open reference row's body, an open row's
 * detail on the web and a settings disclosure set them; anywhere else the well keeps to its box.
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
 * Each child: a hairline above it (none on the first: the well's own is over it) and the tick from
 * the thread, level with the name's middle (a row's 16 px down, an item's 20).
 */
const CHILD =
  "relative scroll-mt-24 border-t border-line first:border-t-0 before:absolute before:left-0 before:h-px before:w-2 before:bg-brass-dim min-[960px]:before:w-3";

/** An open (or linked) child: a faint warm ground under its head and content, its tick lit. */
const CHILD_ON = "bg-[rgba(184,138,78,0.05)] before:bg-brass-hi";

/** A child's padding: just past the tick on the left, the parent's own on the right (a phone). */
const CHILD_PAD = "pl-3 pr-3 min-[960px]:pl-5 min-[960px]:pr-4";

/**
 * The well that holds an open row's children: out to its container's inner edges (`--nest-l`,
 * `--nest-r`), a step darker than the open parent, a hairline over it and none under it.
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
        "m-0 -ml-[var(--nest-l,0px)] -mr-[var(--nest-r,0px)] list-none border-t border-line bg-[rgba(0,0,0,0.22)] p-0",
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

/**
 * A child that opens in place: its name and line, a small chevron, its content full width under it,
 * the thread turning down from its tick beside the content.
 */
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
  const body = open && children;
  return (
    <li
      id={id}
      className={cn(
        CHILD,
        "before:top-4",
        open && CHILD_ON,
        body &&
          "after:absolute after:bottom-3 after:left-[7px] after:top-4 after:w-px after:bg-brass-deep min-[960px]:after:left-[11px]"
      )}
    >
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
            open && "rotate-180 text-brass"
          )}
        />
      </button>
      <Fold open={Boolean(body)}>
        {children ? (
          <div data-nested-open="" className={cn(CHILD_PAD, "pb-3 pt-0.5")}>
            {children}
          </div>
        ) : null}
      </Fold>
    </li>
  );
}
