import * as DialogPrimitive from "@radix-ui/react-dialog";

import { scrimPress, scrimTap } from "@/components/ui/scrim-tap";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import { keyboardSheetStyle, useKeyboardFrame } from "@/lib/use-keyboard-frame";
import { cn } from "@/lib/utils";

import type { SurfaceVariant } from "./surface-context";
import { closeListFirst, keepOpenForPortals } from "./surface-events";
import { SURFACE_STYLE, SurfaceClose, SurfaceKicker, SurfacePane } from "./surface-pane";
import type { SurfaceProps } from "./surface-props";
import { useSurfaceFrame } from "./use-surface-frame";

const SCRIM = "fixed inset-0 z-50 bg-scrim";

// a phone's sheet spans the screen whatever width its caller asks of the drawer or modal it is on
// the web (William, 9 Dec 2026: the forms moved to side panels "are now broken on mobile": the
// catalogue form's 760 px ran off a phone's screen, its close and its Save with it)
const SHEET_WIDTH = "w-auto max-w-none";
const PLATE = "z-[60] flex flex-col border-iron bg-panel bg-fill-plate text-ink";

/**
 * Where each frame sits. How it comes in and goes out is the iron plate's (styles/motion.css, keyed
 * on `data-surface` and Radix's `data-state`): a drawer from the right, a sheet from below, a modal
 * dropped into place, each with a slight overshoot, and out faster.
 */
const FRAME: Record<SurfaceVariant, string> = {
  // a panel from the right, about 600 px: the store, the stash, the forms
  drawer: cn(
    PLATE,
    "fixed inset-y-0 right-0 w-[600px] max-w-full border-l-2 shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),-18px_0_40px_var(--color-shadow)]"
  ),
  // a short read or a confirm in the web's middle; a field's list floats out past its edge (useFloating)
  modal: cn(
    PLATE,
    "fixed left-1/2 top-1/2 max-h-[90vh] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 overflow-visible border-2 shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_24px_60px_var(--color-shadow)]"
  ),
  // full height but for the status bar, so the handle and the × stay reachable (William, 20 Nov
  // 2026: "should be able to go full height as we need the space")
  sheet: cn(
    PLATE,
    "fixed inset-x-0 bottom-0 max-h-[calc(100dvh-env(safe-area-inset-top,0px))] overscroll-x-none border-t-2 shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_-16px_40px_var(--color-shadow)]"
  ),
};

/**
 * A surface opened from a page: the Radix dialog, its scrim and frame, its first view and the
 * views pushed over it. A phone's sheet is dragged down from anywhere to close (`useSheetDrag`),
 * resisting while a form in it holds changes, and sits on the keyboard while it is up
 * (`useKeyboardFrame`). Every way out (the ×, the scrim, a drag, Escape with nothing to answer)
 * goes through `closeAll`, a close from the top: a question it raises is asked in the screen's
 * middle.
 */
export function SurfaceRoot({
  variant,
  open,
  onOpenChange,
  kicker,
  title,
  description,
  describedInBody = false,
  actions,
  dock,
  footer,
  children,
  className,
}: SurfaceProps & { variant: SurfaceVariant }) {
  const sheet = variant === "sheet";
  const { frame, setViewSlot, escape } = useSurfaceFrame({
    variant,
    open,
    rootTitle: typeof title === "string" ? title : "",
    onClose: () => onOpenChange(false),
  });
  const dragRef = useSheetDrag(frame.closeAll, sheet, frame.holding);
  const keyboard = useKeyboardFrame(sheet && open);
  const style = SURFACE_STYLE[variant];

  // a phone's sheet gives its actions (Simple / Advanced, Remove, Revert) a line of their own under
  // the title, the × staying beside it (William, 9 Dec 2026: "the top bar on mobile is still
  // broken, look at editing an item, everything sits on top of each other")
  const ownLine = sheet && Boolean(actions);
  const header = (
    <header className={cn(style.header, ownLine && "flex-wrap")}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {kicker ? <SurfaceKicker>{kicker}</SurfaceKicker> : null}
        <DialogPrimitive.Title className={style.title}>{title}</DialogPrimitive.Title>
        {description ? (
          <DialogPrimitive.Description className="sr-only">
            {description}
          </DialogPrimitive.Description>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-3.5">
        {ownLine ? null : actions}
        <SurfaceClose variant={frame.variant} onClose={frame.closeAll} />
      </div>
      {ownLine ? (
        <div data-surface-actions="" className="flex basis-full flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : frame.closeAll())}
    >
      <DialogPrimitive.Portal>
        {/* a tap outside closes it there and goes no further (scrimTap) */}
        <DialogPrimitive.Overlay
          data-testid="surface-scrim"
          data-surface-scrim=""
          onMouseDown={scrimPress}
          onClick={scrimTap(frame.closeAll)}
          className={cn(SCRIM, sheet && "pointer-events-none")}
        />
        <DialogPrimitive.Content
          ref={sheet ? dragRef : undefined}
          data-metal="plate"
          data-surface={variant}
          {...(description || describedInBody ? {} : { "aria-describedby": undefined })}
          onInteractOutside={keepOpenForPortals}
          onEscapeKeyDown={(event) => {
            closeListFirst(event);
            if (event.defaultPrevented) return;
            event.preventDefault();
            escape();
          }}
          onOpenAutoFocus={sheet ? (event) => event.preventDefault() : undefined}
          style={sheet && keyboard ? keyboardSheetStyle(keyboard) : undefined}
          className={cn(FRAME[variant], className, sheet && SHEET_WIDTH)}
        >
          {sheet ? (
            <div
              data-testid="sheet-handle"
              aria-hidden="true"
              className="flex shrink-0 touch-none justify-center pb-2 pt-2"
            >
              <span className="h-1 w-10 bg-brass-dim" />
            </div>
          ) : null}
          <SurfacePane
            frame={frame}
            header={header}
            dock={dock}
            footer={footer}
            hidden={frame.views.length > 0}
          >
            {children}
          </SurfacePane>
          <div ref={setViewSlot} className="contents" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
