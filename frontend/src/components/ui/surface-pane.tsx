import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { ChevronLeft, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { whenAnimationEnds } from "@/lib/motion/play-once";
import { cn } from "@/lib/utils";

import { SurfaceContext, type SurfaceFrameApi, type SurfaceVariant } from "./surface-context";

/** Each frame's parts. The footer sits at the frame's foot on its own ground: no band under it. */
export const SURFACE_STYLE: Record<
  SurfaceVariant,
  { header: string; title: string; body: string; dock: string; footer: string }
> = {
  drawer: {
    header: "flex shrink-0 items-start justify-between gap-3 border-b border-line px-6 pb-4 pt-5",
    title: "font-display text-[26px] font-bold leading-tight tracking-[0.06em] text-head",
    body: "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-6 pt-[18px]",
    dock: "max-h-[45dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-accent-line bg-surface px-6 py-4",
    footer: "shrink-0 border-t border-line px-6 py-4",
  },
  modal: {
    header: "flex shrink-0 items-start justify-between gap-3 px-8 pb-4 pt-7",
    title: "font-display text-[26px] font-bold leading-tight tracking-[0.06em] text-head",
    body: "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-8 pb-7",
    dock: "max-h-[45dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-accent-line bg-surface px-8 py-4",
    footer: "shrink-0 border-t border-line px-8 py-4",
  },
  sheet: {
    header: "flex shrink-0 items-start justify-between gap-3 px-4 pb-2.5",
    title: "font-display text-[19px] font-bold leading-tight tracking-[0.05em] text-head",
    // its children keep their height and the body scrolls: a button sat straight in it shrank to
    // its text once the sheet ran out of room (William, 2 Dec 2026)
    body: "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4 [&>*]:shrink-0",
    dock: "max-h-[40dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-accent-line bg-surface px-4 py-3",
    footer:
      "shrink-0 border-t border-line px-4 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] pt-3",
  },
};

/** The small accent line above a surface's title ("Battle 5", "Store"). */
export const SurfaceKicker = ({ className, ...props }: HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("text-[11px] uppercase tracking-[0.2em] text-brass", className)} {...props} />
);

/** The × that closes the whole surface, every view on it too ("Close panel" on a drawer). */
export function SurfaceClose({
  variant,
  onClose,
}: {
  variant: SurfaceVariant;
  onClose: () => void;
}) {
  return (
    <IconButton aria-label={variant === "drawer" ? "Close panel" : "Close"} onClick={onClose}>
      <X aria-hidden="true" />
    </IconButton>
  );
}

/** A pushed view's way back, where the kicker sits: "‹ Start a battle". */
export function SurfaceBack({ to, onBack }: { to: string; onBack: () => void }) {
  return (
    <Button
      variant="ghost"
      size="fit"
      aria-label={to ? `Back to ${to}` : "Back"}
      onClick={onBack}
      className="-ml-1 gap-0.5 px-1 py-0.5 text-[11px] uppercase tracking-[0.2em] text-brass [&_svg]:size-3.5"
    >
      <ChevronLeft aria-hidden="true" />
      {to || "Back"}
    </Button>
  );
}

type SurfacePaneProps = {
  frame: SurfaceFrameApi;
  header: ReactNode;
  /** Between the body and the footer, outside the scroll: the picked item's details. */
  dock?: ReactNode;
  footer?: ReactNode;
  /** Another view is up: this one is kept, as it was left, out of sight. */
  hidden?: boolean;
  /** A view pushed over another: it slides in over it once, as it opens (styles/motion.css). */
  pushed?: boolean;
  children: ReactNode;
};

/**
 * One view of a surface: its header, scrolling body, dock and footer. A question raised inside it
 * (`ConfirmDialog`) is drawn in its footer in place of the buttons, which stay mounted, hidden.
 */
export function SurfacePane(props: SurfacePaneProps) {
  const { frame, header, dock, footer, hidden, children } = props;
  const style = SURFACE_STYLE[frame.variant];
  const [confirmSlot, setConfirmSlot] = useState<HTMLElement | null>(null);
  const [asking, setAsking] = useState<string[]>([]);
  const ask = useCallback((id: string, on: boolean) => {
    setAsking((list) => {
      if (on) return list.includes(id) ? list : [...list, id];
      return list.includes(id) ? list.filter((each) => each !== id) : list;
    });
  }, []);
  const value = useMemo(() => ({ frame, pane: { confirmSlot, ask } }), [frame, confirmSlot, ask]);
  // a view kept out of sight comes back scrolled where it was left
  const body = useRef<HTMLDivElement>(null);
  const scrolled = useRef(0);
  useLayoutEffect(() => {
    if (!hidden && body.current) body.current.scrollTop = scrolled.current;
  }, [hidden]);
  const questioned = asking.length > 0;
  const pane = useRef<HTMLDivElement>(null);
  const [pushing, setPushing] = useState(Boolean(props.pushed));
  useLayoutEffect(() => {
    if (!pushing || !pane.current) return;
    return whenAnimationEnds(pane.current, () => setPushing(false));
  }, [pushing]);

  return (
    <SurfaceContext.Provider value={value}>
      <div
        ref={pane}
        data-surface-pane
        data-pushing={pushing || undefined}
        hidden={hidden}
        className={cn("flex min-h-0 flex-1 flex-col", hidden && "hidden")}
      >
        {header}
        <div
          ref={body}
          onScroll={(event) => (scrolled.current = event.currentTarget.scrollTop)}
          className={style.body}
        >
          {children}
        </div>
        {dock ? <div className={style.dock}>{dock}</div> : null}
        <footer hidden={!questioned && !footer} className={style.footer}>
          <div ref={setConfirmSlot} hidden={!questioned} />
          {footer ? <div hidden={questioned}>{footer}</div> : null}
        </footer>
        {frame.variant === "sheet" && !questioned && !footer ? (
          <div className="pb-[env(safe-area-inset-bottom,0px)]" />
        ) : null}
      </div>
    </SurfaceContext.Provider>
  );
}
