import { DEFAULT_DICE_COLOR, hexColour } from "@/lib/dice-3d/look";

import type { Swatch } from "./editor/Swatches";

/**
 * The warband's colour (its `dice_color`: its dice, its campaign map districts and its banner's
 * field) as offered, each a name for its button; the model's default reads as the theme's accent.
 */
export const WARBAND_COLOURS: readonly Swatch[] = [
  { name: "Theme colour", hex: DEFAULT_DICE_COLOR, paint: "accent" },
  { name: "Blood red", hex: "#8b1a1a" },
  { name: "Rust", hex: "#a4471f" },
  { name: "Gold", hex: "#b8860b" },
  { name: "Bone", hex: "#e6d8b5" },
  { name: "Forest green", hex: "#2f5d34" },
  { name: "Teal", hex: "#1d6f73" },
  { name: "Royal blue", hex: "#1f3a93" },
  { name: "Purple", hex: "#5b2a86" },
  { name: "Silver", hex: "#9aa3ad" },
  { name: "Black", hex: "#2a2a2a" },
];

/** Its colour as saved, the model's default for none. */
export const warbandColourOf = (diceColor: string | null | undefined) =>
  hexColour(diceColor) ?? DEFAULT_DICE_COLOR;

/** The sigil's colour when none is picked: bone, as the mock-up's. */
export const BONE = "#f2e7d2";

/** The sigil colours offered: bone (saved blank), then the metals, white and black, and the dyes. */
export const SIGIL_COLOURS: readonly Swatch[] = [
  { name: "Bone", hex: "", paint: BONE },
  { name: "White", hex: "#ffffff" },
  { name: "Gold", hex: "#d4a73c" },
  { name: "Silver", hex: "#c4cad1" },
  { name: "Black", hex: "#1a1a1a" },
  ...WARBAND_COLOURS.filter(
    (colour) => !["Theme colour", "Bone", "Gold", "Silver", "Black"].includes(colour.name)
  ),
];

/** The colour the sigil is drawn in: its own, else bone. */
export function sigilColour(value: string | null | undefined) {
  return hexColour(value) ?? BONE;
}

/**
 * The colour its banner's field is dyed: its colour, the model's default (a colour no screen sets)
 * reading as the theme's accent, as its dice do.
 */
export function bannerColour(diceColor: string | null | undefined) {
  const hex = hexColour(diceColor);
  return hex && hex !== DEFAULT_DICE_COLOR ? hex : "var(--color-accent)";
}

/** Relative luminance (WCAG) of a "#rrggbb". */
function luminance(hex: string) {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/**
 * The colour a roster heading's sigil is drawn in on the dark page: the sigil's own, unless it
 * would vanish there (a black sigil), then the banner's field colour if that reads, else bone.
 */
export function markColour(
  sigilColor: string | null | undefined,
  diceColor: string | null | undefined
) {
  const own = sigilColour(sigilColor);
  if (luminance(own) >= 0.06) return own;
  const field = hexColour(diceColor);
  return field && field !== DEFAULT_DICE_COLOR && luminance(field) >= 0.06 ? field : BONE;
}
