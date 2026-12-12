import * as React from "react";

import { cn } from "@/lib/utils";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

/**
 * Carved capitals (Forge: `uppercase` is Cinzel's), at 700 and closely set (William, 7 Dec 2026:
 * "go with A and 1", the forged plate); on a phone 12 px and closer still (William, 6 Dec 2026, from
 * his phone: "font size still seems too high on most buttons and tabs").
 */
const CARVED =
  "font-bold uppercase tracking-[0.07em] max-[960px]:text-[12px] max-[960px]:tracking-[0.045em]";

/**
 * A forged key (William, 7 Dec 2026: "i am not the biggest fan of our buttons ... they just feel a
 * bit flat"): a bevelled rim lit at its top and left, a shallow drop under it (toned down, William, 7 Dec 2026: "slightly tone down the 3dness"), pressed in with the
 * light falling the other way; disabled, a cold plate whose letters still read, nothing pressed.
 * The press is the iron plate's (William, 9 Dec 2026: "Lets go with B"; styles/motion.css's
 * `motion-key`): down fast to a hard stop, held, and back with a pixel's recoil on release.
 */
const PRESS = "active:translate-y-plate-sink";
const COLD =
  "disabled:translate-y-0 disabled:bg-raised disabled:bg-fill-cold disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-forged-cold disabled:[border-color:var(--key-rim-cold)] disabled:[text-shadow:none]";

/**
 * The one main action of a screen (William, 6 Dec 2026: "Go with b, forge ember"): hot metal, its
 * dark letters AA on every stop (index-css.test.ts), never a glow.
 */
const EMBER = cn(
  "bg-ember bg-fill-ember text-on-ember shadow-ember-key [border-color:var(--ember-rim)] [text-shadow:0_1px_0_rgba(255,210,160,0.3)]",
  "hover:bg-fill-ember-hover",
  PRESS,
  "active:bg-fill-ember-press active:shadow-ember-press active:[border-color:var(--ember-rim-press)]"
);

/** An iron key: faintly hammered and brushed iron (styles/forge/hammered-iron.svg). */
const IRON = cn(
  "bg-surface bg-fill-key shadow-forged [border-color:var(--key-rim)]",
  "hover:bg-fill-key-hover hover:[border-color:var(--key-rim-hover)]",
  PRESS,
  "active:bg-fill-key-press active:shadow-forged-press active:[border-color:var(--key-rim-press)]"
);

/**
 * Buttons (Forge): primary is the ember key, for the one main action of a screen; secondary an iron
 * key; both lettered in carved capitals. Ghost has no box until hovered; danger is a lossy action
 * on a key of old blood; dashed is an empty slot to add to; stud is `IconButton`'s iron square. For
 * a button that holds only an icon use `IconButton`, which requires a label.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border text-sm font-bold leading-none motion-key focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: cn(CARVED, EMBER, COLD),
        secondary: cn(CARVED, IRON, "text-ink", COLD),
        ghost: cn(
          "border-transparent bg-transparent text-text2 hover:bg-raised hover:text-head hover:shadow-forged-cold hover:[border-color:var(--key-rim-cold)]",
          PRESS,
          "active:shadow-forged-press"
        ),
        danger: cn(
          CARVED,
          "bg-fill-danger-key text-danger shadow-forged [border-color:var(--danger-rim)] hover:bg-fill-danger-key-hover",
          PRESS,
          "active:shadow-forged-press active:[border-color:var(--danger-rim-press)]",
          COLD
        ),
        // an empty slot to add to (Add rule, Add item, Add a unit): dashed, in the book serif
        dashed: cn(
          "border-dashed border-strong bg-transparent text-accent-text hover:bg-raised [&_svg]:size-3.5",
          PRESS
        ),
        // IconButton's iron stud
        stud: cn(IRON, "text-text2 hover:text-head", COLD),
        // IconButton's plain look: the icon alone, brighter on hover with no box behind it (William,
        // 12 Dec 2026, of a round mark's close: "highlight just the x, no additional background")
        bare: cn("border-transparent bg-transparent text-text2 hover:text-head", PRESS),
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
