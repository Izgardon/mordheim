import type { ReactNode } from "react";

/** What every surface takes: a `SidePanel`, a `ModalSheet` or a `BottomSheet`. */
export type SurfaceProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The small accent line above the title ("Store", "Battle 5"); a pushed view's way back. */
  kicker?: ReactNode;
  title: ReactNode;
  /** Read to screen readers with the title (sr-only). */
  description?: string;
  /** Its body holds its own Radix `Description` (a confirm's message), read in place of one. */
  describedInBody?: boolean;
  /** Beside the ×: a gold total, a count (not on a phone). */
  actions?: ReactNode;
  /** Between the body and the footer, outside the scroll: the picked item's details. */
  dock?: ReactNode;
  /** Below the scrolling body: its buttons, which a question takes over in place. */
  footer?: ReactNode;
  children: ReactNode;
  /** The frame's own classes (its width on the web); none for a pushed view. */
  className?: string;
  /** An element that opens it (a pencil, an Add new). */
  trigger?: ReactNode;
};
