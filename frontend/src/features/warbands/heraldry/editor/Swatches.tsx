import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export type Swatch = {
  name: string;
  /** What is saved when it is picked. */
  hex: string;
  /** What it is painted: a CSS colour, or the theme's accent. Its `hex` when left out. */
  paint?: string | "accent";
};

type Props = {
  /** The radio group's name, and "Other <label>" for the colour field. */
  label: string;
  swatches: readonly Swatch[];
  /** The saved value, matched against each swatch's `hex`. */
  value: string;
  /** The colour the Other field opens on when the value is none of the swatches'. */
  shown: string;
  onPick: (hex: string) => void;
  disabled?: boolean;
};

/**
 * A row of colour swatches as radios, and Other's colour field for any more (the warband's colour,
 * its sigil's): each is picked with one tap.
 */
export function Swatches({ label, swatches, value, shown, onPick, disabled = false }: Props) {
  const offered = swatches.some((swatch) => swatch.hex === value);
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
      {swatches.map((swatch) => {
        const picked = swatch.hex === value;
        const accent = swatch.paint === "accent";
        return (
          <button
            key={swatch.name}
            type="button"
            role="radio"
            aria-checked={picked}
            aria-label={swatch.name}
            title={swatch.name}
            disabled={disabled}
            onClick={() => onPick(swatch.hex)}
            className={cn(
              "grid h-10 w-10 place-items-center rounded-full border border-strong disabled:cursor-default",
              accent && "bg-accent",
              picked && "outline outline-2 outline-offset-2 outline-ink"
            )}
            style={accent ? undefined : { backgroundColor: swatch.paint ?? swatch.hex }}
          >
            {picked ? (
              <Check aria-hidden="true" className="h-4 w-4 text-white mix-blend-difference" />
            ) : null}
          </button>
        );
      })}
      <label
        className={cn(
          "relative grid h-10 min-w-10 place-items-center rounded-full border border-dashed border-strong px-3 text-xs font-bold text-accent-text",
          !offered && "outline outline-2 outline-offset-2 outline-ink",
          disabled && "opacity-50"
        )}
        style={offered ? undefined : { backgroundColor: shown }}
      >
        <span className={offered ? undefined : "sr-only"}>Other</span>
        <input
          type="color"
          aria-label={`Other ${label.toLowerCase()}`}
          value={shown}
          disabled={disabled}
          onChange={(event) => onPick(event.target.value.toLowerCase())}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
        />
      </label>
    </div>
  );
}
