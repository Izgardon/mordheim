import { createContext, useContext } from "react";

/**
 * One surface system (William, 7 Dec 2026: "we need to look at modals stacking on top of
 * eachother ... ideally in certain places we would just add the new actions onto that current
 * modal, either extend or take over the current space"): a drawer on the web's right, a modal in
 * its middle, a sheet from a phone's bottom. Nothing opens over one of them: a yes/no question
 * takes its footer in place (`ConfirmDialog` inside it), and a bigger second step takes over the
 * same frame as a view with a way back (any `SidePanel`, `ModalSheet` or `BottomSheet` opened
 * inside it).
 */
export type SurfaceVariant = "drawer" | "modal" | "sheet";

/** A view pushed over the surface's first one: its name for the way back, and its own closing. */
export type StackedView = { id: string; title: string; close: () => void };

export type SurfaceFrameApi = {
  variant: SurfaceVariant;
  /** The first view's title, which the first view pushed goes back to. */
  rootTitle: string;
  views: StackedView[];
  /** Where pushed views are drawn, beside the first view (hidden while one is up). */
  viewSlot: HTMLElement | null;
  pushView: (view: StackedView) => void;
  renameView: (id: string, title: string) => void;
  dropView: (id: string) => void;
  /** The ×, the scrim, a drag down: every view closes, newest first, then the surface. */
  closeAll: () => void;
  /** A question a view raised while closing was answered no: the surface stays. */
  stopClosing: () => void;
  /** Escape answers the newest question, else goes back from the newest view, else closes. */
  addEscape: (id: string, answer: () => void) => void;
  removeEscape: (id: string) => void;
};

/** One view of a surface (its first, or one pushed): the footer its questions take over. */
export type SurfacePaneApi = {
  confirmSlot: HTMLElement | null;
  /** A question opens (true) or goes (false); while any is open the footer is the question. */
  ask: (id: string, asking: boolean) => void;
};

export type SurfaceContextValue = { frame: SurfaceFrameApi; pane: SurfacePaneApi };

export const SurfaceContext = createContext<SurfaceContextValue | null>(null);

/** The surface this is drawn in, if any. */
export const useSurface = () => useContext(SurfaceContext);

export const PHONE = "(max-width: 960px)";
