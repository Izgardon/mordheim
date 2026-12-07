import * as React from "react";
import { CircleHelp } from "lucide-react";

// utils
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-media-query";

// other
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Tooltip } from "@components/tooltip";
import { scrimTap } from "@/components/ui/scrim-tap";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import { useStackHeight } from "@/components/ui/use-stack-height";
import { keyboardSheetStyle, useKeyboardFrame } from "@/lib/use-keyboard-frame";

/**
 * Outside-interaction handler for anything built on the Radix dialog: a tap inside a portaled
 * dropdown or select (or anything marked `data-allow-dialog-interaction`) keeps the dialog open.
 */
/**
 * Escape in a search whose list is open closes the list only (a combobox, as WAI-ARIA has it), not
 * the drawer or sheet around it with the form being filled in.
 */
function closeListFirst(event: { target: EventTarget | null; preventDefault: () => void }) {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    target.getAttribute("role") === "combobox" &&
    target.getAttribute("aria-expanded") === "true"
  ) {
    event.preventDefault();
  }
}

function keepOpenForPortals(event: { target: EventTarget | null; preventDefault: () => void }) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  if (
    target.closest("[data-radix-popper-content-wrapper]") ||
    target.closest("[data-radix-select-content]") ||
    target.closest("[data-allow-dialog-interaction]")
  ) {
    event.preventDefault();
  }
}

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;
const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, style, ...props }, ref) => {
  return (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
        "fixed inset-0 z-50 bg-scrim data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        className
      )}
      style={style}
      {...props}
    />
  );
});
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

type DialogContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  helpContent?: React.ReactNode;
  helpMinWidth?: number;
  helpMaxWidth?: number;
  innerClassName?: string;
};

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(
  (
    {
      className,
      children,
      helpContent,
      helpMinWidth = 320,
      helpMaxWidth = 520,
      innerClassName,
      style,
      onInteractOutside,
      onOpenAutoFocus,
      ...props
    },
    ref
  ) => {
    const isMobile = useMediaQuery("(max-width: 960px)");
    // a phone's dialog is a bottom sheet, dragged down to close through its own Close
    const closeRef = React.useRef<HTMLButtonElement>(null);
    const dragRef = useSheetDrag(() => closeRef.current?.click(), isMobile);
    // one opened over another of its kind is at least as tall as it
    const [stackRef, under] = useStackHeight(isMobile ? "sheet" : "modal");
    const contentRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        dragRef(node);
        stackRef(node);
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [dragRef, stackRef, ref]
    );
    // a phone's dialog sits on the keyboard while it is up, as tall as what it leaves
    const keyboard = useKeyboardFrame(isMobile);
    const keyboardStyle = isMobile ? keyboardSheetStyle(keyboard) : undefined;
    const handleOpenAutoFocus: React.ComponentPropsWithoutRef<
      typeof DialogPrimitive.Content
    >["onOpenAutoFocus"] = (event) => {
      if (isMobile) {
        event.preventDefault();
        return;
      }
      onOpenAutoFocus?.(event);
    };

    const handleInteractOutside: React.ComponentPropsWithoutRef<
      typeof DialogPrimitive.Content
    >["onInteractOutside"] = (event) => {
      onInteractOutside?.(event);
      if (event.defaultPrevented) {
        return;
      }
      keepOpenForPortals(event);
    };

    return (
      <DialogPortal>
        {isMobile ? (
          // a tap outside closes it there and goes no further (scrimTap)
          <DialogOverlay
            data-testid="dialog-scrim"
            onClick={scrimTap(() => closeRef.current?.click())}
            className="mobile-dialog-overlay pointer-events-none"
          />
        ) : (
          <DialogClose asChild>
            <DialogOverlay onClick={(event) => event.stopPropagation()} />
          </DialogClose>
        )}
        <DialogPrimitive.Content
          ref={contentRef}
          data-stack={isMobile ? "sheet" : "modal"}
          data-metal="plate"
          className={cn(
            // overflow visible: a field's list floats out past the edge (useFloating); the body scrolls inside
            "fixed inset-x-0 bottom-0 z-[60] w-full max-h-[calc(100dvh-env(safe-area-inset-top,0px))] overflow-visible overscroll-x-none border-t-2 border-iron bg-panel bg-fill-plate shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_-16px_40px_var(--color-shadow)] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "min-[960px]:left-[50%] min-[960px]:top-[50%] min-[960px]:bottom-auto min-[960px]:w-[calc(100%-2rem)] min-[960px]:max-h-[90vh] min-[960px]:-translate-x-1/2 min-[960px]:-translate-y-1/2 min-[960px]:border-2 min-[960px]:border-iron min-[960px]:shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_24px_60px_var(--color-shadow)] min-[960px]:data-[state=closed]:zoom-out-95 min-[960px]:data-[state=open]:zoom-in-95 min-[960px]:data-[state=closed]:slide-out-to-left-1/2 min-[960px]:data-[state=closed]:slide-out-to-top-[48%] min-[960px]:data-[state=open]:slide-in-from-left-1/2 min-[960px]:data-[state=open]:slide-in-from-top-[48%]",
            className,
            "max-[959px]:!max-w-full"
          )}
          style={{ ...keyboardStyle, ...style }}
          onOpenAutoFocus={handleOpenAutoFocus}
          onInteractOutside={handleInteractOutside}
          {...props}
        >
          <div
            className={cn(
              "pointer-events-auto relative flex max-h-[calc(100dvh-env(safe-area-inset-top,0px))] flex-col overflow-x-hidden pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] pt-4 text-[15px] text-ink min-[960px]:max-h-[90vh] min-[960px]:py-8",
              innerClassName
            )}
            style={
              keyboardStyle
                ? { maxHeight: keyboardStyle.maxHeight }
                : under
                  ? { minHeight: `${under}px` }
                  : undefined
            }
          >
            <div className="mb-3 flex justify-center min-[960px]:hidden">
              <span className="h-1 w-10 bg-brass-dim" />
              {/* its click (a drag down, a tap outside) closes the dialog and goes no further */}
              <DialogPrimitive.Close
                ref={closeRef}
                hidden
                tabIndex={-1}
                aria-hidden="true"
                onClick={(event) => event.stopPropagation()}
              />
            </div>
            {/* the side padding is the body's own (William: "modal scroll bar is in a bad place as
                it sits on top of content"): its scrollbar runs down the modal's edge, a gutter
                away from the inputs and text */}
            <div className="scrollbar-hidden-mobile flex min-h-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto overscroll-x-none overscroll-y-contain px-4 min-[960px]:px-8">
              {children}
            </div>
          </div>
          {helpContent ? (
            <div className="absolute left-3 top-3">
              <Tooltip
                trigger={
                  <button
                    type="button"
                    className="relative flex h-8 w-8 items-center justify-center border border-border bg-transparent text-faint transition hover:text-head"
                    aria-label="Help"
                  >
                    <CircleHelp className="h-4 w-4" />
                  </button>
                }
                content={helpContent}
                minWidth={helpMinWidth}
                maxWidth={helpMaxWidth}
                className="inline-flex"
              />
            </div>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPortal>
    );
  }
);
DialogContent.displayName = "DialogContent";

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col items-start gap-2 space-y-0 overflow-visible text-left",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";
/**
 * The buttons stay below the body as it scrolls (William, 12 Nov 2026: "yes, sticky to the bottom
 * where it makes sense"), as the phone's bottom sheet already keeps its footer: the dialog scrolls
 * its header, body and footer in one column, so a long form used to scroll its buttons out of
 * sight. It spans the body's side gutter, so the content passes under it and not beside it.
 */
const STICKY_FOOTER =
  "sticky bottom-0 mt-auto z-10 -mx-4 border-t border-line bg-panel px-4 pt-3.5 min-[960px]:-mx-8 min-[960px]:px-8 min-[960px]:pt-4";

/**
 * A dialog's buttons. On a phone they share the width, each a thumb-sized 48 px, as the bottom
 * sheets' own footers are (William, 1 Dec 2026, of Lock in, Discard changes? and the other
 * confirms: "Sure").
 */
const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
  const isMobile = useMediaQuery("(max-width: 960px)");
  return (
    <div
      className={cn(
        isMobile
          ? "flex flex-row flex-wrap gap-2 [&>*]:min-h-12 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:px-3 [&>*]:text-[15px]"
          : "flex flex-row justify-end gap-2",
        STICKY_FOOTER,
        className
      )}
      {...props}
    />
  );
};
DialogFooter.displayName = "DialogFooter";
const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "font-display text-[26px] font-bold leading-tight tracking-[0.06em] text-head max-[960px]:text-[22px]",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;
/** The small accent line above a dialog, drawer or sheet title ("Battle 5", "Store"). */
const DialogKicker = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("text-[11px] uppercase tracking-[0.2em] text-brass", className)} {...props} />
);
DialogKicker.displayName = "DialogKicker";

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("hidden", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;
export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogKicker,
  DialogDescription,
  closeListFirst,
  keepOpenForPortals,
};
