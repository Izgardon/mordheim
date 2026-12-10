import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { AskAt, StackedView, SurfaceFrameApi, SurfaceVariant } from "./surface-context";

/**
 * A surface's stack of views and the order its Escape answers in. `onClose` is the surface's own
 * closing (its caller's `onOpenChange(false)`), reached through `closeAll`: each view pushed over
 * it is closed first, newest first, and one that asks first ("Discard your changes?") holds the
 * rest until it is answered. Every close from the surface's top (the ×, the scrim, a drag, Escape,
 * a view's Back) runs through `fromTop`, so a question it raises knows to ask in the screen's
 * middle (`askAt`), the flag kept until the closes it set off have run.
 */
export function useSurfaceFrame({
  variant,
  open,
  rootTitle,
  onClose,
}: {
  variant: SurfaceVariant;
  open: boolean;
  rootTitle: string;
  onClose: () => void;
}) {
  const [views, setViews] = useState<StackedView[]>([]);
  const [viewSlot, setViewSlot] = useState<HTMLElement | null>(null);
  const [closing, setClosing] = useState(false);
  const closingView = useRef<string | null>(null);
  const viewsNow = useRef(views);
  viewsNow.current = views;
  const close = useRef(onClose);
  close.current = onClose;
  const escapes = useRef<{ id: string; answer: () => void }[]>([]);
  const topClose = useRef(false);
  const holders = useRef(new Set<string>());

  const fromTop = useCallback((run: () => void) => {
    topClose.current = true;
    try {
      run();
    } finally {
      // the views it closes close in a layout effect of the same update, before this runs
      window.setTimeout(() => (topClose.current = false), 0);
    }
  }, []);
  const askAt = useCallback((): AskAt => (topClose.current ? "top" : "bottom"), []);
  const hold = useCallback((id: string, holding: boolean) => {
    if (holding) holders.current.add(id);
    else holders.current.delete(id);
  }, []);
  const holding = useCallback(() => holders.current.size > 0, []);

  const pushView = useCallback((view: StackedView) => {
    setViews((list) => [...list.filter((each) => each.id !== view.id), view]);
  }, []);
  const renameView = useCallback((id: string, title: string) => {
    setViews((list) =>
      list.some((each) => each.id === id && each.title !== title)
        ? list.map((each) => (each.id === id ? { ...each, title } : each))
        : list
    );
  }, []);
  const dropView = useCallback((id: string) => {
    setViews((list) =>
      list.some((each) => each.id === id) ? list.filter((each) => each.id !== id) : list
    );
  }, []);
  const closeAll = useCallback(() => {
    fromTop(() => {
      if (viewsNow.current.length) setClosing(true);
      else close.current();
    });
  }, [fromTop]);
  const stopClosing = useCallback(() => {
    closingView.current = null;
    setClosing(false);
  }, []);
  const addEscape = useCallback((id: string, answer: () => void) => {
    escapes.current = [...escapes.current.filter((each) => each.id !== id), { id, answer }];
  }, []);
  const removeEscape = useCallback((id: string) => {
    escapes.current = escapes.current.filter((each) => each.id !== id);
  }, []);
  /** Escape: the newest question or view answers it, else the surface closes. */
  const escape = useCallback(() => {
    const newest = escapes.current[escapes.current.length - 1];
    if (newest) fromTop(newest.answer);
    else closeAll();
  }, [closeAll, fromTop]);

  // closing everything: the newest view closes, then the next, then the surface itself
  useLayoutEffect(() => {
    if (!closing) return;
    const top = views[views.length - 1];
    if (!top) {
      closingView.current = null;
      setClosing(false);
      close.current();
    } else if (closingView.current !== top.id) {
      closingView.current = top.id;
      top.close();
    }
  }, [closing, views]);

  // the surface closed by its caller (a save, a Cancel): its views close with it
  useLayoutEffect(() => {
    if (open) return;
    for (const view of [...viewsNow.current].reverse()) view.close();
  }, [open]);

  const frame: SurfaceFrameApi = useMemo(
    () => ({
      variant,
      rootTitle,
      views,
      viewSlot,
      pushView,
      renameView,
      dropView,
      closeAll,
      fromTop,
      askAt,
      hold,
      holding,
      stopClosing,
      addEscape,
      removeEscape,
    }),
    [
      variant,
      rootTitle,
      views,
      viewSlot,
      pushView,
      renameView,
      dropView,
      closeAll,
      fromTop,
      askAt,
      hold,
      holding,
      stopClosing,
      addEscape,
      removeEscape,
    ]
  );
  return { frame, setViewSlot, escape };
}
