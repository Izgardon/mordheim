import { createContext, useContext } from "react";

/**
 * One surface system (William, 7 Dec 2026: "we need to look at modals stacking on top of
 * eachother ... ideally in certain places we would just add the new actions onto that current
 * modal, either extend or take over the current space"): a drawer on the web's right, a modal in
 * its middle, a sheet from a phone's bottom. Nothing opens over one of them but a yes/no question
 * asked from its top: one raised from its footer takes the footer in place (`ConfirmDialog`
 * inside it), one raised from its top is a small card in the screen's middle (`AskAt`), and a
 * bigger second step takes over the same frame as a view with a way back (any `SidePanel`,
 * `ModalSheet` or `BottomSheet` opened inside it).
 */
export type SurfaceVariant = "drawer" | "modal" | "sheet";

/**
 * Where a question is asked (William, 10 Dec 2026: "when on mobile and i swipe a form sheet away
 * that has changes it can be unclear i have to click save or discard as i am looking at the top of
 * the screen", then "could we make it center of screen and not full width?"): where the close that
 * raised it came from. A close from the surface's own top (its ×, a tap outside, a drag down,
 * Escape, a view's Back) asks in a small card in the screen's middle; one from a button in its
 * footer (Cancel) asks in the footer.
 */
export type AskAt = "top" | "bottom";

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
  /** Runs a close asked from the surface's top: a question it raises is asked in the middle. */
  fromTop: (run: () => void) => void;
  /** Where a question raised now is asked: the top while a close from the top runs. */
  askAt: () => AskAt;
  /** A form in it holds unsaved changes (true) or no longer does: a drag down is refused. */
  hold: (id: string, holding: boolean) => void;
  /** Whether any form in it holds unsaved changes. */
  holding: () => boolean;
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
