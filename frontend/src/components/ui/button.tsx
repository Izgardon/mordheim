import * as React from "react";

import { cn } from "@/lib/utils";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

/**
 * Carved capitals (Forge: `uppercase` is Cinzel's), spaced; on a phone 12 px and closer set (William,
 * 6 Dec 2026, from his phone: "font size still seems too high on most buttons and tabs").
 */
const CARVED =
  "font-semibold uppercase tracking-[0.1em] max-[960px]:text-[12px] max-[960px]:tracking-[0.06em]";

/**
 * The one main action of a screen (William, 6 Dec 2026: "Go with b, forge ember"): a hot ember key
 * with dark letters, a darker rim and a faint heat at its top, never a glow; pressed in, it darkens
 * and sinks; disabled, it is a cold plate whose letters still read. Extras on the same screen are
 * secondary (iron).
 */
const EMBER =
  "border-ember-deep bg-ember bg-fill-ember text-on-ember shadow-ember-key [text-shadow:0_1px_0_rgba(255,214,170,0.35)] hover:bg-fill-ember-hover active:translate-y-px active:bg-fill-ember-press active:shadow-ember-press disabled:border-iron-hi disabled:bg-raised disabled:bg-fill-cold disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-bevel disabled:[text-shadow:none]";

/**
 * Buttons (Forge): primary is the ember key, for the one main action of a screen; secondary an iron
 * key; both lettered in carved capitals. Ghost has no box until hovered; danger is a lossy action
 * in danger colours; dashed is an empty slot to add to. For a button that holds only an icon use `IconButton`, which requires a label.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border text-sm font-bold leading-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: cn(CARVED, EMBER),
        secondary: cn(
          CARVED,
          "border-iron-hi bg-surface bg-fill-iron text-ink shadow-key hover:border-brass-dim hover:bg-fill-iron-hover"
        ),
        ghost: "border-transparent bg-transparent text-text2 hover:bg-raised hover:text-head",
        danger: cn(CARVED, "border-danger-line bg-transparent text-danger hover:bg-danger-bg"),
        // an empty slot to add to (Add rule, Add item, Add a unit): dashed, in the book serif
        dashed:
          "border-dashed border-strong bg-transparent text-accent-text hover:bg-raised [&_svg]:size-3.5",
      },
      size: {
        // a phone's button is a 44 px tap target, never less
        default: "h-10 px-4 max-[960px]:h-11 max-[960px]:px-3",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-5 max-[960px]:px-3.5",
        icon: "h-11 w-11 p-0 [&_svg]:size-[18px]",
        // its height, padding and type set where it sits (a dashed slot inline with its row)
        fit: "h-auto",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        data-variant={variant ?? "primary"}
        type={asChild ? undefined : (type ?? "button")}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
