import { useState } from "react";

import { Button } from "@/components/ui/button";
import { WARBAND_COLOURS, warbandColourOf } from "@/features/warbands/heraldry/colours";
import { Swatches } from "@/features/warbands/heraldry/editor/Swatches";
import { updateWarband } from "@/features/warbands/api/warbands-core";
import type { Warband } from "@/features/warbands/types/warband-types";
import { rollDice } from "@/lib/dice";
import { showRoll } from "@/lib/dice-3d";
import { getErrorMessage } from "@/lib/get-error-message";

import { FormError, SettingsCard } from "./settings-ui";

/**
 * Settings → Your warband's colour (William, 4 Dec 2026, its dice; 6 Dec 2026, its heraldry): the
 * 3D dice its player throws, the colour other members see his rolls and his districts on the
 * campaign map in, and his banner's dye. A swatch saves as it is picked; any other colour comes
 * from the colour field. Try throws two dice in it.
 */
export default function ColourCard({
  warband,
  canEdit,
  onSaved,
}: {
  warband: Warband;
  canEdit: boolean;
  onSaved: (patch: Partial<Warband>) => void;
}) {
  const chosen = warbandColourOf(warband.dice_color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async (hex: string) => {
    if (hex === chosen) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateWarband(warband.id, { dice_color: hex });
      onSaved({ dice_color: updated.dice_color });
    } catch (failure) {
      setError(getErrorMessage(failure, "Couldn't save the colour."));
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
      <Swatches
        label="Dice colour"
        swatches={WARBAND_COLOURS}
        value={chosen}
        shown={chosen}
        onPick={(hex) => void save(hex)}
        disabled={!canEdit || saving}
      />
      <FormError message={error} />
    </SettingsCard>
  );
}
