/**
 * The dice's colours: the warband's `dice_color`, else the theme's accent, with labels dark or light
 * by what reads on that body. The model's default colour (`DEFAULT_DICE_COLOR` in
 * apps/warbands/models/warband.py) is set by no screen, so it reads as no choice: the theme's.
 */
export const DEFAULT_DICE_COLOR = "#2e8555";
const FALLBACK_ACCENT = "#e49a58";
const DARK_LABEL = "#1c1209";
const LIGHT_LABEL = "#f8eedb";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** "#abc" and "#aabbccdd" as "#aabbcc", or null for anything that isn't a hex colour. */
export function hexColour(value: string | null | undefined) {
  const text = (value ?? "").trim();
  if (!HEX.test(text)) return null;
  const digits = text.slice(1);
  const six = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits.slice(0, 6);
  return `#${six.toLowerCase()}`;
}

/** Relative luminance (WCAG) of a "#rrggbb". */
function luminance(hex: string) {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The same colour a step darker, for the body's second tone. */
function shade(hex: string, by = 0.72) {
  const part = (start: number) =>
    Math.round(parseInt(hex.slice(start, start + 2), 16) * by)
      .toString(16)
      .padStart(2, "0");
  return `#${part(1)}${part(3)}${part(5)}`;
}

export type DiceLook = { body: string; edge: string; label: string };

/** The theme's accent as the page has it now (dark or light), or ours when it can't be read. */
export function themeAccent() {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue("--color-accent");
    return hexColour(value) ?? FALLBACK_ACCENT;
  } catch {
    return FALLBACK_ACCENT;
  }
}

export function diceLook(colour: string | null | undefined, accent = themeAccent()): DiceLook {
  const chosen = hexColour(colour);
  const body =
    chosen && chosen !== DEFAULT_DICE_COLOR ? chosen : (hexColour(accent) ?? FALLBACK_ACCENT);
  const label = luminance(body) > 0.18 ? DARK_LABEL : LIGHT_LABEL;
  return { body, edge: shade(body), label };
}
