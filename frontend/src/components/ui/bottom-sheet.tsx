import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { closeListFirst, DialogKicker, keepOpenForPortals } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { scrimTap } from "@/components/ui/scrim-tap";
import { useSheetDrag } from "@/components/ui/use-sheet-drag";
import { useStackHeight } from "@/components/ui/use-stack-height";
import { keyboardSheetStyle, useKeyboardFrame } from "@/lib/use-keyboard-frame";
import { cn } from "@/lib/utils";

type BottomSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The small accent line above the title ("Battle 5", "Quick reference"). */
  kicker?: React.ReactNode;
  title: React.ReactNode;
  /** Read to screen readers with the title (sr-only). */
  description?: string;
  /** Between the body and the footer, outside the scroll: the picked item's details. */
  dock?: React.ReactNode;
  /** Stays below the scrolling body: the sheet's confirm or cancel. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

/**
 * The phone's sheet from the bottom: a drag handle, a header, a scrolling body, a footer. Dragged
 * down from anywhere it closes (`useSheetDrag`). With the keyboard up it sits on the keyboard
 * and shrinks to what is left (`useKeyboardFrame`), so its footer and the end of its body stay
 * reachable.
 */
export function BottomSheet({
  open,
  onOpenChange,
  kicker,
  title,
  description,
  dock,
  footer,
  children,
  className,
}: BottomSheetProps) {
  const dragRef = useSheetDrag(() => onOpenChange(false));
  const keyboard = useKeyboardFrame(open);
  const [stackRef, under] = useStackHeight("sheet");
  const contentRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      dragRef(node);
      stackRef(node);
    },
    [dragRef, stackRef]
  );
  // with the keyboard up it fits what the keyboard leaves, which a min-height would override
  const style = keyboard
    ? keyboardSheetStyle(keyboard)
    : under
      ? { minHeight: `${under}px` }
      : undefined;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* a tap outside closes it there and goes no further (scrimTap) */}
        <DialogPrimitive.Overlay
          data-testid="sheet-scrim"
          onClick={scrimTap(() => onOpenChange(false))}
          className="pointer-events-none fixed inset-0 z-50 bg-scrim data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        />
        <DialogPrimitive.Content
          ref={contentRef}
          data-stack="sheet"
          data-metal="plate"
          {...(description ? {} : { "aria-describedby": undefined })}
          onInteractOutside={keepOpenForPortals}
          onEscapeKeyDown={closeListFirst}
          onOpenAutoFocus={(event) => event.preventDefault()}
          style={style}
          className={cn(
            // full height but for the status bar, so the handle and the × stay reachable
            // (William, 20 Nov 2026: "should be able to go full height as we need the space")
            "fixed inset-x-0 bottom-0 z-[60] flex max-h-[calc(100dvh-env(safe-area-inset-top,0px))] flex-col border-t-2 border-iron bg-panel bg-fill-plate text-ink shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_-16px_40px_var(--color-shadow)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
            className
          )}
        >
          <div
            data-testid="sheet-handle"
            aria-hidden="true"
            className="flex touch-none justify-center pb-2 pt-2"
          >
            <span className="h-1 w-10 bg-brass-dim" />
          </div>
          <header className="flex items-start justify-between gap-3 px-4 pb-2.5">
            <div className="flex min-w-0 flex-col gap-px">
              {kicker ? <DialogKicker>{kicker}</DialogKicker> : null}
              <DialogPrimitive.Title className="font-display text-[19px] font-bold leading-tight tracking-[0.05em] text-head">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="sr-only">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton aria-label="Close">
                <X aria-hidden="true" />
              </IconButton>
            </DialogPrimitive.Close>
          </header>
          {/* its children keep their height and the body scrolls: a button sat straight in it
              shrank to its text once the sheet ran out of room (William, 2 Dec 2026) */}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-4 [&>*]:shrink-0">
            {children}
          </div>
          {dock ? (
            <div className="max-h-[40dvh] shrink-0 overflow-y-auto overscroll-contain border-t border-accent-line bg-surface px-4 py-3">
              {dock}
            </div>
          ) : null}
          {footer ? (
            <footer className="border-t border-line px-4 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] pt-3">
              {footer}
            </footer>
          ) : (
            <div className="pb-[env(safe-area-inset-bottom,0px)]" />
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
