import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Gem } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

import { useGemTravel } from "./tab-travel";

type TabListProps = React.HTMLAttributes<HTMLDivElement> & {
  /** The tablist's accessible name ("Warband", "Campaign"). */
  "aria-label": string;
};

type Overflow = { before: boolean; after: boolean };

/** Which way the row has more tabs out of sight (a pixel's slack for rounding). */
export function tabOverflow(
  el: Pick<HTMLElement, "scrollLeft" | "scrollWidth" | "clientWidth">
): Overflow {
  return {
    before: el.scrollLeft > 1,
    after: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
  };
}

/** Follows the row's scroll and size, so the fades show only where tabs are hidden. */
function useOverflow(ref: React.RefObject<HTMLDivElement | null>) {
  const [overflow, setOverflow] = React.useState<Overflow>({ before: false, after: false });
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setOverflow((now) => {
        const next = tabOverflow(el);
        return now.before === next.before && now.after === next.after ? now : next;
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [ref]);
  return overflow;
}

/** The edge of a row with more tabs past it: a fade to the page and a chevron that scrolls on. */
function MoreTabs({ side, onPress }: { side: "before" | "after"; onPress: () => void }) {
  const Icon = side === "after" ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={side === "after" ? "More tabs" : "Earlier tabs"}
      onClick={onPress}
      className={cn(
        "absolute bottom-px top-0 z-10 flex w-10 items-center text-brass",
        side === "after"
          ? "right-0 justify-end bg-gradient-to-l from-page from-40% to-transparent pr-0.5"
          : "left-0 justify-start bg-gradient-to-r from-page from-40% to-transparent pl-0.5"
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/**
 * A row of tabs on a ruled line (Forge): small leather tabs, never oversized. A row wider than its
 * place scrolls sideways, and says so (William, 6 Dec 2026: "Tab sections aren't clear that they
 * keep scrolling"): the edge with more tabs past it fades into the page under a brass chevron, which
 * scrolls the row on; the tab picked scrolls into view, and its ember travels there from the tab
 * left (`useGemTravel`).
 */
export const TabList = React.forwardRef<HTMLDivElement, TabListProps>(
  ({ className, children, ...props }, ref) => {
    const inner = React.useRef<HTMLDivElement | null>(null);
    const overflow = useOverflow(inner);
    useGemTravel(inner);
    const setRefs = (el: HTMLDivElement | null) => {
      inner.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    };
    const scrollBy = (direction: 1 | -1) =>
      inner.current?.scrollBy({
        left: direction * inner.current.clientWidth * 0.6,
        behavior: "smooth",
      });
    return (
      <div className="relative">
        <div
          ref={setRefs}
          role="tablist"
          className={cn(
            "scrollbar-hidden flex gap-1.5 overflow-x-auto border-b border-line",
            className
          )}
          onClick={(event) => {
            const tab = (event.target as HTMLElement).closest<HTMLElement>('[role="tab"]');
            tab?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
          }}
          {...props}
        >
          {children}
        </div>
        {overflow.before ? <MoreTabs side="before" onPress={() => scrollBy(-1)} /> : null}
        {overflow.after ? <MoreTabs side="after" onPress={() => scrollBy(1)} /> : null}
      </div>
    );
  }
);
TabList.displayName = "TabList";

type TabProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "role" | "aria-selected"> & {
  selected: boolean;
};

/**
 * One tab: carved capitals on leather; the chosen one brass-edged, open to the page below it, with
 * its ember.
 */
export const Tab = React.forwardRef<HTMLButtonElement, TabProps>(
  ({ selected, className, children, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      role="tab"
      aria-selected={selected}
      className={cn(
        "-mb-px inline-flex min-h-10 shrink-0 items-center justify-center gap-[7px] border px-3 font-display text-[11.5px] font-semibold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-[960px]:min-h-11 max-[960px]:px-2.5 max-[960px]:text-[11px] max-[960px]:tracking-[0.06em]",
        selected
          ? "border-brass-dim border-b-page bg-fill-tab-on text-head shadow-[inset_0_1px_0_rgba(227,196,141,0.25)]"
          : "border-line border-b-transparent bg-fill-tab text-faint hover:text-text2",
        className
      )}
      {...props}
    >
      {selected ? <Gem /> : null}
      {children}
    </button>
  )
);
Tab.displayName = "Tab";
