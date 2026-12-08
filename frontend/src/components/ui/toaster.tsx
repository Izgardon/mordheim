import type { CSSProperties } from "react";
import { Toaster } from "sonner";

// Forge: an iron plate with a brass rivet in each top corner and a brass edge down its left side,
// ink text, and the danger and good tokens for errors and successes (rich colours). Sonner paints
// its toast's background, border and text from these variables.
const toasterStyle = {
  "--normal-bg": "var(--rivets), var(--fill-iron)",
  "--normal-border": "var(--iron-hi)",
  "--normal-text": "var(--color-ink)",
  "--error-bg": "var(--rivets), var(--color-danger-bg)",
  "--error-border": "var(--color-danger-line)",
  "--error-text": "var(--color-danger)",
  // mixed onto the panel the good tint is solid, so a page's titles never show through a toast
  // (William, 21 Nov 2026)
  "--success-bg": "var(--rivets), color-mix(in srgb, var(--color-good) 12%, var(--color-panel))",
  "--success-border": "var(--color-good-line)",
  "--success-text": "var(--color-good)",
  "--border-radius": "0px",
  fontFamily: "var(--font-body)",
} as CSSProperties;

// Sonner styles its parts with two attributes ([data-sonner-toast][data-styled]); a class written
// three times ([&&&]:) outweighs them, wherever its stylesheet lands, with no !important.
const toastClassNames = {
  toast:
    "[&&&]:border-l-[3px] [&&&]:border-l-brass [&&&]:shadow-[var(--shadow-bevel),0_16px_40px_var(--color-shadow)]",
  title: "[&&&]:text-sm [&&&]:font-bold",
  description: "[&&&]:text-[13px] [&&&]:text-text2",
  closeButton:
    "[&&&]:rounded-none [&&&]:border-iron-hi [&&&]:bg-panel [&&&]:text-text2 hover:[&&&]:bg-raised hover:[&&&]:text-head",
  // sonner's 24 px buttons are a toast's Undo at the table: tall enough to tap on a phone. Each is an
  // iron key lettered in carved capitals. Sonner paints a button's text and background with rules as
  // heavy as five classes (its dark cancel), inserted after our stylesheet, so these are written six
  // times over; at three, Reload read as a blank bone block (its text and background both the toast's
  // text colour).
  actionButton:
    "[&&&&&&]:h-9 [&&&&&&]:rounded-none [&&&&&&]:border [&&&&&&]:border-iron-hi [&&&&&&]:bg-surface [&&&&&&]:bg-fill-iron [&&&&&&]:px-3 [&&&&&&]:text-xs [&&&&&&]:font-semibold [&&&&&&]:uppercase [&&&&&&]:tracking-[0.08em] [&&&&&&]:text-accent-text [&&&&&&]:shadow-key hover:[&&&&&&]:border-brass-dim hover:[&&&&&&]:bg-fill-iron-hover",
  cancelButton:
    "[&&&&&&]:h-9 [&&&&&&]:rounded-none [&&&&&&]:border [&&&&&&]:border-iron-hi [&&&&&&]:bg-surface [&&&&&&]:bg-fill-iron [&&&&&&]:px-3 [&&&&&&]:text-xs [&&&&&&]:font-semibold [&&&&&&]:uppercase [&&&&&&]:tracking-[0.08em] [&&&&&&]:text-ink [&&&&&&]:shadow-key hover:[&&&&&&]:bg-fill-iron-hover",
};

// The installed iPhone app draws the page under the status bar (black-translucent), so a toast at
// the top keeps sonner's gap (16 px on a phone, 24 on a tablet) below the notch, not the screen's edge.
const BELOW_THE_NOTCH = { top: "calc(env(safe-area-inset-top, 0px) + 16px)" };
const BELOW_THE_BAR = { top: "calc(env(safe-area-inset-top, 0px) + 24px)" };

/**
 * A toast goes with a swipe up, left or right (William, 8 Dec 2026: "make top notifications in app be
 * swipable to close on mobile"); sonner's own default for the top of the screen is up alone.
 */
export const TOAST_SWIPES: ("top" | "left" | "right")[] = ["top", "left", "right"];

/** Mounted once at the app root; call `toast(...)` from "sonner" anywhere. */
export function AppToaster() {
  return (
    <Toaster
      theme="dark"
      position="top-center"
      richColors
      closeButton
      swipeDirections={TOAST_SWIPES}
      offset={BELOW_THE_BAR}
      mobileOffset={BELOW_THE_NOTCH}
      style={toasterStyle}
      toastOptions={{ classNames: toastClassNames }}
    />
  );
}
