import { createContext, useContext, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { Fold } from "@/components/ui/fold";
import { Lozenge } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

import { HeadLabel } from "./ReferenceHead";

/** A sortable column's heading: which way the list sorts by it (null: not by it) and its click. */
export type ColumnSort = { direction: "asc" | "desc" | null; onSort: () => void };

/**
 * A web column after the name: its heading, the width class its cells share, and its sort. A
 * `numeric` column (a price, a fee, a rating) sets its heading and figures to the right, the
 * figures bold, so a column of them lines up.
 */
export type ReferenceColumn = {
  label: string;
  className: string;
  sort?: ColumnSort;
  numeric?: boolean;
};

const NO_COLUMNS: ReferenceColumn[] = [];
const ColumnsContext = createContext<ReferenceColumn[]>(NO_COLUMNS);

const HEAD = "py-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass";
const NUMERIC_HEAD = "flex justify-end pr-[18px] text-right";
const NUMERIC_CELL =
  "items-end pr-[18px] text-right text-[16px] font-bold text-head [&>span]:whitespace-nowrap";

type ReferenceListProps = {
  /** The first column's heading on the web ("Item"); with `columns`, a header row shows. */
  nameLabel?: string;
  /** The name column's sort, where the list sorts by more than one column. */
  nameSort?: ColumnSort;
  /**
   * The web's columns after the name (none: the name's heading alone); a phone leaves them out
   * and shows each row's `aside` instead.
   */
  columns?: ReferenceColumn[];
  /** Shown in place of the rows when there are none. */
  empty?: ReactNode;
  children: ReactNode;
  isEmpty: boolean;
};

/**
 * The reference pages' list (Forge): one iron plate of rows bound at its corners, raised off the
 * stone (lighter than the page, a deep soft drop: William, 7 Dec 2026, "go with 2 and 4"), with a
 * sticky heading band on the web.
 */
export function ReferenceList({
  nameLabel,
  nameSort,
  columns,
  empty,
  children,
  isEmpty,
}: ReferenceListProps) {
  return (
    <ColumnsContext.Provider value={columns ?? NO_COLUMNS}>
      <div
        data-metal="plate"
        className="relative border-2 border-iron bg-surface bg-fill-raised shadow-raised"
      >
        {columns ? (
          <div className="sticky top-0 z-[3] flex min-h-[42px] items-center gap-3 border-b border-brass-deep bg-rail bg-fill-band px-4 shadow-[0_1px_0_#000]">
            {/* pl: a row's chevron (14px) and its gap (12px) */}
            <span className={cn(HEAD, "min-w-0 flex-1 pl-[26px]")}>
              <HeadLabel label={nameLabel} sort={nameSort} />
            </span>
            {columns.map((column) => (
              <span
                key={column.label}
                className={cn(HEAD, column.className, column.numeric && NUMERIC_HEAD)}
              >
                <HeadLabel label={column.label} sort={column.sort} />
              </span>
            ))}
          </div>
        ) : null}
        {isEmpty ? (
          <p className="m-0 px-4 py-6 text-sm text-text2">{empty}</p>
        ) : (
          <ul className="m-0 list-none p-0">{children}</ul>
        )}
      </div>
    </ColumnsContext.Provider>
  );
}

/** The DOM id of a row, which Search everything's links scroll to. */
export const rowDomId = (id: string) => `ref-${id}`;

type ReferenceRowProps = {
  /** The row's key in `?open=`: unique on its page. */
  id: string;
  open: boolean;
  onToggle: () => void;
  name: ReactNode;
  /** The line under the name: kind, list, lore. */
  sub?: ReactNode;
  /** A short warning under the name: "Skaven only". */
  warn?: string;
  /** Greyed: restricted for your warband. */
  dim?: boolean;
  /** The web's cells, one per column of the list. */
  cells?: ReactNode[];
  /** The right side of a row with no cells (a phone): price and rarity, a fee. */
  aside?: ReactNode;
  /** A control beside the row's button, not in it (a weight box); on the web, the last column. */
  trailing?: ReactNode;
  /** What the open row shows. */
  children?: ReactNode;
};

/** One row: its name, kind and figures; it opens in place to its rules and actions. */
export function ReferenceRow(props: ReferenceRowProps) {
  const columns = useContext(ColumnsContext);
  const { open } = props;
  const button = (
    <button
      type="button"
      aria-expanded={open}
      onClick={props.onToggle}
      className={cn(
        "flex min-h-[50px] w-full min-w-0 flex-1 items-center gap-3 bg-transparent py-2 text-left hover:bg-[rgba(184,138,78,0.06)] hover:shadow-[inset_2px_0_0_var(--brass-dim)]",
        props.cells ? "px-4" : "px-3",
        props.trailing !== undefined && "pr-0"
      )}
    >
      {props.cells ? (
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
            open ? "rotate-0" : "-rotate-90"
          )}
        />
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className={cn("text-[16px]", props.dim ? "font-semibold text-text2" : ENTRY_TITLE)}>
          {props.name}
        </span>
        {props.sub ? <span className={cn("text-[13px]", ENTRY_SUB)}>{props.sub}</span> : null}
        {props.warn ? (
          <span className="text-xs font-semibold text-danger">{props.warn}</span>
        ) : null}
      </span>
      {props.cells
        ? props.cells.map((cell, index) => (
            <span
              key={columns[index]?.label ?? index}
              className={cn(
                "flex flex-col gap-px text-[13px]",
                props.dim ? "text-muted-foreground" : "text-text2",
                columns[index]?.className,
                columns[index]?.numeric && NUMERIC_CELL
              )}
            >
              {cell}
            </span>
          ))
        : null}
      {!props.cells && props.aside ? (
        // half the row at most, and its lines wrap as the name's do, so a long fee
        // ("90 gc + 5 Campaign points") never squeezes the name into a column
        // (William, 20 Nov 2026)
        <span className="flex min-w-0 max-w-[50%] flex-col items-end text-right">
          {props.aside}
        </span>
      ) : null}
      {props.cells ? null : (
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      )}
    </button>
  );
  return (
    <li
      id={rowDomId(props.id)}
      className={cn(
        "scroll-mt-24 border-t border-[#27221d] first:border-t-0",
        open && "bg-[#211c17] shadow-[inset_2px_0_0_var(--brass)]"
      )}
    >
      {props.trailing !== undefined ? (
        <div className="flex items-center">
          {button}
          <span
            className={cn(
              "flex shrink-0 items-center justify-end",
              props.cells ? "pl-3 pr-4" : "pl-2 pr-3",
              columns[columns.length - 1]?.className
            )}
          >
            {props.trailing}
          </span>
        </div>
      ) : (
        button
      )}
      <Fold open={open && Boolean(props.children)}>
        {/* a nested list inside reaches out to the row's edges, short of its open band (nested-list.tsx) */}
        <div className={props.cells ? "" : "px-3 pb-3.5 [--nest-l:10px] [--nest-r:12px]"}>
          {props.children}
        </div>
      </Fold>
    </li>
  );
}

/** Price over rarity, right-aligned (a row's aside or a cell). */
export function PriceRarity({
  price,
  rarity,
  rare,
}: {
  price: string;
  rarity: string;
  rare: boolean;
}) {
  return (
    <>
      <span className="font-mono text-[15px] font-bold text-head">{price}</span>
      <RarityTag rarity={rarity} rare={rare} />
    </>
  );
}

/** An item's rarity as a small struck tag: brass with its lozenge when rare, iron when common. */
export function RarityTag({ rarity, rare }: { rarity: string; rare: boolean }) {
  return (
    <span
      className={cn(
        "mt-0.5 inline-flex w-fit items-center gap-1.5 whitespace-nowrap border px-2 text-[11px] font-bold uppercase tracking-[0.08em]",
        rare
          ? "border-brass-deep bg-accent-soft text-brass-hi"
          : "border-[#3a332b] bg-[#120f0d] text-muted-foreground"
      )}
    >
      {rare ? <Lozenge /> : null}
      {rarity}
    </span>
  );
}

/**
 * The rows a long list shows: the first `step`, more on asking, and never fewer than reach the
 * open row (a link from Search everything).
 */
export function useShownRows<T>(rows: T[], openIndex: number, step = 60) {
  const [limit, setLimit] = useState(step);
  const shown = Math.max(limit, openIndex + 1);
  return {
    rows: rows.slice(0, shown),
    more: Math.max(0, rows.length - shown),
    showMore: () => setLimit(shown + step),
  };
}

/** "Showing 60 of 247" and the button for the next ones. */
export function ShowMore({
  shown,
  total,
  onMore,
}: {
  shown: number;
  total: number;
  onMore: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-[13px] text-muted-foreground">
        Showing {shown} of {total}
      </span>
      {shown < total ? (
        <Button variant="secondary" className="min-h-11" onClick={onMore}>
          Show {Math.min(60, total - shown)} more
        </Button>
      ) : null}
    </div>
  );
}
