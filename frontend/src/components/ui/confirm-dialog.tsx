import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { Button, type ButtonProps } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

import { ConfirmStrip } from "./confirm-strip";
import { scrimPress, scrimTap } from "./scrim-tap";
import { PHONE, useSurface, type AskAt, type SurfaceContextValue } from "./surface-context";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  description: ReactNode;
  /** The question; without one, the confirm button's text names it, unseen. */
  title?: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: ButtonProps["variant"];
  cancelVariant?: ButtonProps["variant"];
  confirmDisabled?: boolean;
  isConfirming?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  className?: string;
  /** More to read under the message, e.g. what the action would affect. */
  children?: ReactNode;
  /** Why the last confirm failed: shown in the question, which stays. */
  error?: string;
  /** Inside a surface, where it is asked: a card in the screen's middle (top), or its footer (the default). */
  at?: AskAt;
};

type Resolved = Required<
  Pick<ConfirmDialogProps, "confirmText" | "cancelText" | "confirmVariant" | "cancelVariant">
> &
  ConfirmDialogProps;

/** Inside a surface, raised from its footer: the footer becomes the question until it is answered. */
function ConfirmInFooter({
  surface,
  at: _at,
  ...props
}: Resolved & { surface: SurfaceContextValue }) {
  const { open } = props;
  const { ask, confirmSlot } = surface.pane;
  const { addEscape, removeEscape, stopClosing } = surface.frame;
  const id = useId();
  const cancel = useRef(() => {});
  cancel.current = () => {
    props.onCancel?.();
    props.onOpenChange(false);
    stopClosing();
  };
  useLayoutEffect(() => {
    if (!open) return;
    ask(id, true);
    addEscape(id, () => cancel.current());
    return () => {
      ask(id, false);
      removeEscape(id);
    };
  }, [open, id, ask, addEscape, removeEscape]);
  if (!open || !confirmSlot) return null;
  return createPortal(<ConfirmStrip {...props} onCancel={() => cancel.current()} />, confirmSlot);
}

/**
 * Inside a surface, raised from its top (a drag down, a tap outside, its × or Escape): a small
 * card in the screen's middle over it (William, 10 Dec 2026: "could we make it center of screen
 * and not full width?"), where the eye is whichever end the close came from. A tap outside it,
 * Escape or No answers no and the surface stays; its first button, the safe one, is focused.
 */
function ConfirmCentred({
  surface,
  at: _at,
  className,
  ...props
}: Resolved & { surface: SurfaceContextValue }) {
  const { stopClosing } = surface.frame;
  const cancel = () => {
    props.onCancel?.();
    props.onOpenChange(false);
    stopClosing();
  };
  const title = props.title ?? props.confirmText;
  return (
    <DialogPrimitive.Root open={props.open} onOpenChange={(next) => (next ? null : cancel())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-surface-scrim=""
          onMouseDown={scrimPress}
          onClick={scrimTap(cancel)}
          className="fixed inset-0 z-[70] bg-scrim"
        />
        <DialogPrimitive.Content
          data-metal="plate"
          data-surface-ask=""
          aria-describedby={undefined}
          className={cn(ASK_CARD, className)}
        >
          <ConfirmStrip
            {...props}
            title={
              <DialogPrimitive.Title asChild>
                <span>{title}</span>
              </DialogPrimitive.Title>
            }
            onCancel={cancel}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const ASK_CARD = cn(
  "fixed left-1/2 top-1/2 z-[80] w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2",
  "border-2 border-iron bg-panel bg-fill-plate px-5 pb-5 pt-4 text-ink",
  "shadow-[inset_0_0_0_1px_var(--iron-dark),var(--shadow-bevel),0_24px_60px_var(--color-shadow)]"
);

/** From a page, with no surface open: a small modal (a sheet on a phone). */
function ConfirmModal(props: Resolved) {
  const isMobile = useMediaQuery(PHONE);
  const cancel = () => {
    props.onCancel?.();
    props.onOpenChange(false);
  };
  return (
    <ModalSheet
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.title ?? <span className="sr-only">{props.confirmText}</span>}
      className={cn("max-w-[520px]", props.className)}
      describedInBody
      footer={
        <div
          className={
            isMobile
              ? "flex gap-2 [&>*]:min-h-12 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:px-3"
              : "flex justify-end gap-2"
          }
        >
          <Button variant={props.cancelVariant} onClick={cancel} disabled={props.isConfirming}>
            {props.cancelText}
          </Button>
          <Button
            variant={props.confirmVariant}
            onClick={props.onConfirm}
            disabled={props.isConfirming || props.confirmDisabled}
          >
            {props.confirmText}
          </Button>
        </div>
      }
    >
      <DialogPrimitive.Description asChild>
        <div className="text-[15px] leading-relaxed text-text2">{props.description}</div>
      </DialogPrimitive.Description>
      {props.children}
      {props.error ? (
        <p
          role="alert"
          className="m-0 border border-danger-line bg-danger-bg px-3.5 py-3 text-sm text-danger"
        >
          {props.error}
        </p>
      ) : null}
    </ModalSheet>
  );
}

/**
 * A yes/no question. Raised inside a drawer, modal or sheet from its footer it is asked there, in
 * place (William, 7 Dec 2026: "ideally in certain places we would just add the new actions onto
 * that current modal ... for simple things like discard"); raised from its top (`at`), it is a
 * small card in the screen's middle. Escape or No answers no, a refusal stays in it. Raised from a
 * page, it is a small modal of its own.
 */
export function ConfirmDialog({
  confirmText = "Confirm",
  cancelText = "Cancel",
  confirmVariant = "danger",
  cancelVariant = "secondary",
  ...props
}: ConfirmDialogProps) {
  const surface = useSurface();
  const resolved = { confirmText, cancelText, confirmVariant, cancelVariant, ...props };
  if (!surface) return <ConfirmModal {...resolved} />;
  return props.at === "top" ? (
    <ConfirmCentred surface={surface} {...resolved} />
  ) : (
    <ConfirmInFooter surface={surface} {...resolved} />
  );
}
