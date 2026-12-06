import { useState } from "react";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { updateWarband } from "@/features/warbands/api/warbands-core";
import type { Warband } from "@/features/warbands/types/warband-types";
import { rollDice } from "@/lib/dice";
import { showRoll } from "@/lib/dice-3d";
import { DEFAULT_DICE_COLOR, hexColour } from "@/lib/dice-3d/look";
import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import { FormError, SettingsCard } from "./settings-ui";

/** The colours offered, each a name for its button; the model's default reads as the theme's. */
export const DICE_COLOURS = [
  { name: "Theme colour", hex: DEFAULT_DICE_COLOR },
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
] as const;

const chosenOf = (warband: Warband) => hexColour(warband.dice_color) ?? DEFAULT_DICE_COLOR;

/**
 * Settings → Your warband's dice colour (William, 4 Dec 2026): the 3D dice its player throws, and
 * the colour other members see his rolls (and his districts on the campaign map) in. A swatch saves
 * as it is picked; any other colour comes from the colour field. Try throws two dice in it.
 */
export default function DiceColourCard({
  warband,
  canEdit,
  onSaved,
}: {
  warband: Warband;
  canEdit: boolean;
  onSaved: (patch: Partial<Warband>) => void;
}) {
  const chosen = chosenOf(warband);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const offered = DICE_COLOURS.some((colour) => colour.hex === chosen);

  const save = async (hex: string) => {
    if (hex === chosen) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateWarband(warband.id, { dice_color: hex });
      onSaved({ dice_color: updated.dice_color });
    } catch (failure) {
      setError(getErrorMessage(failure, "Couldn't save the dice colour."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard
      title="Dice colour"
      action={
        <Button
          variant="secondary"
          onClick={() => showRoll({ dice: "2D6", values: rollDice(2), colour: chosen })}
        >
          Try
        </Button>
      }
    >
      <div role="radiogroup" aria-label="Dice colour" className="flex flex-wrap items-center gap-2">
        {DICE_COLOURS.map((colour) => {
          const picked = colour.hex === chosen;
          const theme = colour.hex === DEFAULT_DICE_COLOR;
          return (
            <button
              key={colour.hex}
              type="button"
              role="radio"
              aria-checked={picked}
              aria-label={colour.name}
              title={colour.name}
              disabled={!canEdit || saving}
              onClick={() => void save(colour.hex)}
              className={cn(
                "grid h-10 w-10 place-items-center rounded-full border border-strong disabled:cursor-default",
                theme && "bg-accent",
                picked && "outline outline-2 outline-offset-2 outline-ink"
              )}
              style={theme ? undefined : { backgroundColor: colour.hex }}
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
            !canEdit && "opacity-50"
          )}
          style={offered ? undefined : { backgroundColor: chosen }}
        >
          <span className={offered ? undefined : "sr-only"}>Other</span>
          <input
            type="color"
            aria-label="Other dice colour"
            value={chosen}
            disabled={!canEdit || saving}
            onChange={(event) => void save(event.target.value.toLowerCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </label>
      </div>
      <FormError message={error} />
    </SettingsCard>
  );
}
