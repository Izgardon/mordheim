import { useEffect, useId, useRef, type ReactNode } from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

import { PHONE } from "./surface-context";

export type ConfirmStripProps = {
  /** The question: "Discard your changes?", "Delete item". */
  title?: ReactNode;
  /** What it does, above the buttons. */
  description: ReactNode;
  /** More to read under it, e.g. what the action would affect. */
  children?: ReactNode;
  /** Why the last answer failed: shown here, the question staying. */
  error?: string;
  confirmText: string;
  cancelText: string;
  confirmVariant: ButtonProps["variant"];
  cancelVariant: ButtonProps["variant"];
  confirmDisabled?: boolean;
  isConfirming?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Escape answers no from anywhere on the page (a question on a page's own bar). */
  escapeAnswers?: boolean;
  className?: string;
};

/**
 * A yes/no question asked in place of the buttons that raised it (William, 7 Dec 2026: "add the
 * new actions onto that current modal ... for simple things like discard"): the question, its
 * line, a refusal kept in it, and No then Yes, the safe one focused. A phone gives the two the
 * width between them, each 48 px tall.
 */
export function ConfirmStrip({
  title,
  description,
  children,
  error,
  confirmText,
  cancelText,
  confirmVariant,
  cancelVariant,
  confirmDisabled = false,
  isConfirming = false,
  onConfirm,
  onCancel,
  escapeAnswers = false,
  className,
}: ConfirmStripProps) {
  const isMobile = useMediaQuery(PHONE);
  const titleId = useId();
  const lineId = useId();
  const no = useRef<HTMLButtonElement>(null);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(() => no.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!escapeAnswers) return;
    const answer = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel.current();
    };
    document.addEventListener("keydown", answer);
    return () => document.removeEventListener("keydown", answer);
  }, [escapeAnswers]);

  return (
    <div
      role="alertdialog"
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : confirmText}
      aria-describedby={lineId}
      className={cn("flex flex-col gap-2.5", className)}
    >
      {title ? (
        <p
          id={titleId}
          className="m-0 font-display text-[15px] font-bold leading-snug tracking-[0.04em] text-head"
        >
          {title}
        </p>
      ) : null}
      <div
        id={lineId}
        className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto text-[15px] leading-relaxed text-text2"
      >
        {description}
        {children}
      </div>
      {error ? (
        <p
          role="alert"
          className="m-0 border border-danger-line bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
      <div
        className={
          isMobile
            ? "flex gap-2 [&>*]:min-h-12 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:px-3"
            : "flex justify-end gap-2"
        }
      >
        <Button ref={no} variant={cancelVariant} onClick={onCancel} disabled={isConfirming}>
          {cancelText}
        </Button>
        <Button
          variant={confirmVariant}
          onClick={onConfirm}
          disabled={isConfirming || confirmDisabled}
        >
          {confirmText}
        </Button>
      </div>
    </div>
  );
}
