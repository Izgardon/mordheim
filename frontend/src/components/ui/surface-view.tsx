import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { useMediaQuery } from "@/lib/use-media-query";

import { PHONE, type SurfaceContextValue } from "./surface-context";
import { SURFACE_STYLE, SurfaceBack, SurfaceClose, SurfacePane } from "./surface-pane";
import type { SurfaceProps } from "./surface-props";

/**
 * A surface opened inside another takes over its frame (William, 7 Dec 2026: "for more
 * complicated secondary modals then we have to think of a better solution"): its own header,
 * whose kicker is the way back naming the view under it, its body and footer, while the view
 * under it is kept as it was left, out of sight. Back (or Escape) closes it alone; the × closes
 * them all.
 */
export function SurfaceView({
  surface,
  open,
  onOpenChange,
  title,
  actions,
  dock,
  footer,
  children,
}: SurfaceProps & { surface: SurfaceContextValue }) {
  const { frame } = surface;
  const { pushView, renameView, dropView, addEscape, removeEscape } = frame;
  const id = useId();
  const isMobile = useMediaQuery(PHONE);
  const back = useRef(() => onOpenChange(false));
  back.current = () => onOpenChange(false);
  const name = typeof title === "string" ? title : "";
  const named = useRef(name);
  named.current = name;

  useLayoutEffect(() => {
    if (!open) return;
    const close = () => back.current();
    pushView({ id, title: named.current, close });
    addEscape(id, close);
    return () => {
      dropView(id);
      removeEscape(id);
    };
  }, [open, id, pushView, dropView, addEscape, removeEscape]);
  useLayoutEffect(() => {
    if (open) renameView(id, name);
  }, [open, id, name, renameView]);

  const index = frame.views.findIndex((view) => view.id === id);
  if (!open || index < 0 || !frame.viewSlot) return null;
  const under = index === 0 ? frame.rootTitle : frame.views[index - 1].title;
  const style = SURFACE_STYLE[frame.variant];

  const header = (
    <header className={style.header}>
      <div className="flex min-w-0 flex-col items-start gap-0.5">
        <SurfaceBack to={under} onBack={() => back.current()} />
        <h2 className={style.title}>{title}</h2>
      </div>
      <div className="flex shrink-0 items-center gap-3.5">
        {isMobile ? null : actions}
        <SurfaceClose variant={frame.variant} onClose={frame.closeAll} />
      </div>
    </header>
  );
  return createPortal(
    <SurfacePane
      frame={frame}
      header={header}
      dock={dock}
      footer={footer}
      hidden={index !== frame.views.length - 1}
    >
      {children}
    </SurfacePane>,
    frame.viewSlot
  );
}
