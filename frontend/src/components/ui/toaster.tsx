import type { CSSProperties } from "react";
import { Toaster } from "sonner";

import { useTheme } from "@/lib/theme";

// Design E: a square panel with the accent line, ink text, and the danger and good tokens for
// errors and successes (rich colours). Sonner reads these variables; the classes below square its
// buttons, which it rounds itself.
const toasterStyle = {
  "--normal-bg": "var(--color-panel)",
  "--normal-border": "var(--color-accent-line)",
  "--normal-text": "var(--color-ink)",
  "--error-bg": "var(--color-danger-bg)",
  "--error-border": "var(--color-danger-line)",
  "--error-text": "var(--color-danger)",
  // the token is a see-through tint in the dark theme, which let the page's titles show through a
  // toast (William, 21 Nov 2026): mixed onto the panel it is solid in both themes
  "--success-bg": "color-mix(in srgb, var(--color-good) 12%, var(--color-panel))",
  "--success-border": "var(--color-good-line)",
  "--success-text": "var(--color-good)",
  "--border-radius": "0px",
  fontFamily: "var(--font-body)",
} as CSSProperties;

const toastClassNames = {
  toast: "!shadow-[0_16px_40px_var(--color-shadow)]",
  title: "!text-sm !font-bold",
  description: "!text-[13px] !text-text2",
  closeButton:
    "!rounded-none !border-border !bg-panel !text-text2 hover:!bg-raised hover:!text-head",
  // sonner's 24 px buttons are a toast's Undo at the table: tall enough to tap on a phone
  actionButton: "!h-9 !rounded-none !bg-primary !px-3 !font-bold !text-on-accent",
  cancelButton: "!h-9 !rounded-none !bg-raised !px-3 !text-ink",
};

// The installed iPhone app draws the page under the status bar (black-translucent), so a toast at
// the top keeps sonner's gap (16 px on a phone, 24 on a tablet) below the notch, not the screen's edge.
const BELOW_THE_NOTCH = { top: "calc(env(safe-area-inset-top, 0px) + 16px)" };
const BELOW_THE_BAR = { top: "calc(env(safe-area-inset-top, 0px) + 24px)" };

/** Mounted once at the app root; call `toast(...)` from "sonner" anywhere. Follows the theme. */
export function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      richColors
      closeButton
      offset={BELOW_THE_BAR}
      mobileOffset={BELOW_THE_NOTCH}
      style={toasterStyle}
      toastOptions={{ classNames: toastClassNames }}
    />
  );
}
