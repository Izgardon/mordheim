import * as React from "react";

import { Gem } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

type TabListProps = React.HTMLAttributes<HTMLDivElement> & {
  /** The tablist's accessible name ("Warband", "Campaign"). */
  "aria-label": string;
};

/** A row of tabs on a ruled line (Forge): small leather tabs, never oversized. */
export const TabList = React.forwardRef<HTMLDivElement, TabListProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="tablist"
      className={cn("flex gap-1.5 border-b border-line", className)}
      {...props}
    />
  )
);
TabList.displayName = "TabList";

type TabProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "role" | "aria-selected"> & {
  selected: boolean;
};

/**
 * One tab: carved capitals on leather; the chosen one brass-edged, open to the page below it, with
 * its wyrdstone.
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
