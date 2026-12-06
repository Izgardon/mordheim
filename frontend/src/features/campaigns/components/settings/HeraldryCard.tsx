import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Banner } from "@/features/warbands/heraldry/Banner";
import { bannerColour } from "@/features/warbands/heraldry/colours";
import { HeraldryDialog } from "@/features/warbands/heraldry/editor/HeraldryDialog";
import { heraldryOf } from "@/features/warbands/heraldry/heraldry";
import type { Warband } from "@/features/warbands/types/warband-types";

import { SettingsCard } from "./settings-ui";

/**
 * Settings → Your warband's heraldry (William, 6 Dec 2026: "it should then sit in your warband
 * settings"): the banner it flies, as the web hangs it and a phone flies it, and the heraldry
 * editor the page's own banner opens, to raise one or change it.
 */
export default function HeraldryCard({
  warband,
  canEdit,
  onSaved,
  onEdit,
}: {
  warband: Warband;
  canEdit: boolean;
  onSaved: (patch: Partial<Warband>) => void;
  /** Opens the editor elsewhere (a workshop's Settings closes for it, so sheets never stack). */
  onEdit?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const raised = heraldryOf(warband);
  const banner = raised && {
    shape: raised.shape,
    sigil: raised.sigil,
    colour: bannerColour(warband.dice_color),
    sigilColour: raised.sigilColour,
  };
  return (
    <SettingsCard
      title="Heraldry"
      action={
        canEdit ? (
          <Button
            variant={raised ? "secondary" : "primary"}
            onClick={() => (onEdit ? onEdit() : setEditing(true))}
          >
            {raised ? "Edit banner" : "Raise your banner"}
          </Button>
        ) : null
      }
    >
      {banner ? (
        <div className="flex">
          <Banner
            {...banner}
            variant="hanging"
            label="Your banner"
            className="h-40 w-auto drop-shadow-md max-[960px]:hidden"
          />
          <Banner
            {...banner}
            variant="streamer"
            className="h-9 w-auto drop-shadow min-[961px]:hidden"
          />
        </div>
      ) : null}
      {editing ? (
        <HeraldryDialog open onOpenChange={setEditing} warband={warband} onSaved={onSaved} />
      ) : null}
    </SettingsCard>
  );
}
