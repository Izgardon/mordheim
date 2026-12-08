import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { StackedView, SurfaceFrameApi, SurfaceVariant } from "./surface-context";

/**
 * A surface's stack of views and the order its Escape answers in. `onClose` is the surface's own
 * closing (its caller's `onOpenChange(false)`), reached through `closeAll`: each view pushed over
 * it is closed first, newest first, and one that asks first ("Discard your changes?") holds the
 * rest until it is answered.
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
    if (viewsNow.current.length) setClosing(true);
    else close.current();
  }, []);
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
    if (newest) newest.answer();
    else closeAll();
  }, [closeAll]);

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
      stopClosing,
      addEscape,
      removeEscape,
    ]
  );
  return { frame, setViewSlot, escape };
}
