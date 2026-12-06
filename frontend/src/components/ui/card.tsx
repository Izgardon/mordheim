import * as React from "react";

import { Gem } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

type CardProps = React.HTMLAttributes<HTMLElement> & {
  /** The element to render ("section", "article"...); a div by default. */
  as?: React.ElementType;
  /** An open card (a unit shown in full): brass-edged, bound with iron corner plates, its ember. */
  expanded?: boolean;
  /** A big panel (After the battle, the health check): bound with iron corner plates. */
  plate?: boolean;
};

/**
 * A card (Forge): an iron-edged plate with a brass rivet in each top corner; a big panel's corners
 * bound with iron plates instead; open, its edge turns brass, iron plates bind its corners and a
 * small ember sits at its crown (styles/forge/forge.css).
 */
const Card = React.forwardRef<HTMLElement, CardProps>(
  (
    { as: Component = "div", className, expanded = false, plate = false, children, ...props },
    ref
  ) => (
    <Component
      ref={ref}
      data-expanded={expanded || undefined}
      data-metal={expanded || plate ? "plate" : "rivets"}
      className={cn(
        "relative border-2 bg-surface text-ink shadow-plate",
        expanded ? "border-brass-deep bg-fill-open" : "border-iron bg-fill-plate",
        className
      )}
      {...props}
    >
      {expanded ? (
        <Gem className="absolute -top-2 left-1/2 z-[2] h-3.5 w-3.5 -translate-x-1/2" />
      ) : null}
      {children}
    </Component>
  )
);
Card.displayName = "Card";

export { Card };
