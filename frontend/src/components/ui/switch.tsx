import * as React from "react";

import { cn } from "@/lib/utils";

export type SwitchProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "onChange" | "role" | "aria-checked"
> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Shown beside the track, inside the control; without it give the switch an `aria-label`. */
  children?: React.ReactNode;
  /** "pill" (the default) boxes a labelled switch; "plain" is the thin track and its text only. */
  look?: "pill" | "plain";
};

/**
 * An on/off switch with a square knob in an iron track, brass when on; with a label it reads as a
 * pressed box when on, or (plain) a thin track beside its text with no box.
 */
const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
  ({ checked, onCheckedChange, children, className, onClick, look = "pill", ...props }, ref) => {
    if (look === "plain") {
      return (
        <button
          ref={ref}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented) onCheckedChange(!checked);
          }}
          className={cn(
            "inline-flex min-h-8 items-center gap-2 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
            checked ? "text-ink" : "text-text2",
            className
          )}
          {...props}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex h-3.5 w-7 shrink-0 border p-px shadow-well",
              checked
                ? "justify-end border-brass bg-fill-brass"
                : "justify-start border-iron-hi bg-fill-well"
            )}
          >
            <span className={cn("h-2.5 w-2.5", checked ? "bg-[#2a1d10]" : "bg-muted-foreground")} />
          </span>
          {children}
        </button>
      );
    }
    return (
      <button
        ref={ref}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) onCheckedChange(!checked);
        }}
        className={cn(
          "inline-flex items-center gap-2.5 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          children ? "min-h-11 border px-3" : "p-1",
          children &&
            (checked
              ? "border-brass-dim bg-accent-soft text-accent-hi"
              : "border-iron-hi bg-fill-iron text-text2 shadow-bevel"),
          className
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex h-[18px] w-[34px] shrink-0 border p-px shadow-well",
            checked
              ? "justify-end border-brass bg-fill-brass"
              : "justify-start border-iron-hi bg-fill-well"
          )}
        >
          <span className={cn("h-3.5 w-3.5", checked ? "bg-[#2a1d10]" : "bg-muted-foreground")} />
        </span>
        {children}
      </button>
    );
  }
);
Switch.displayName = "Switch";

export { Switch };
