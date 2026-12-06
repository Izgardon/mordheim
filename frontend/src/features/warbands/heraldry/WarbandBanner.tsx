import { useState } from "react";

import type { Warband } from "@/features/warbands/types/warband-types";
import { cn } from "@/lib/utils";

import { Banner } from "./Banner";
import { bannerColour } from "./colours";
import { HeraldryDialog } from "./editor/HeraldryDialog";
import { heraldryOf } from "./heraldry";

type Props = {
  warband: Warband;
  /** Whoever may edit the warband raises and changes its banner here. */
  canEdit: boolean;
  onSaved: (patch: Partial<Warband>) => void;
  variant: "hanging" | "streamer";
  className?: string;
};

/** An empty gilt rod with the banner's outline in dashes under it, or a streamer's outline. */
function EmptyBanner({ variant }: { variant: Props["variant"] }) {
  if (variant === "streamer") {
    return (
      <svg viewBox="0 0 300 40" aria-hidden="true" className="h-9 w-auto">
        <path
          d="M2 2H296L278 20 296 38H2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="8 6"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="-8 -14 136 234" aria-hidden="true" className="h-full w-auto">
      <path
        d="M6 2H114V196L60 164 6 196Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeDasharray="9 7"
      />
      <rect x="-1" y="-8" width="122" height="7" rx="2" fill="#b8923f" />
      <circle cx="-3" cy="-4.5" r="4.5" fill="#d9b86a" />
      <circle cx="123" cy="-4.5" r="4.5" fill="#d9b86a" />
    </svg>
  );
}

/**
 * A warband's banner on its page (heraldry, William, 6 Dec 2026: "Can we make it intuitive to add
 * your banner when on the page, it should then sit in your warband settings"): the banner it flies,
 * which its editors tap to change; while it flies none, a quiet empty rod reading Raise your banner
 * for them and nothing for anyone else. Both open the heraldry editor.
 */
export function WarbandBanner({ warband, canEdit, onSaved, variant, className }: Props) {
  const [editing, setEditing] = useState(false);
  const raised = heraldryOf(warband);
  if (!raised && !canEdit) return null;

  const drawn = raised ? (
    <Banner
      shape={raised.shape}
      sigil={raised.sigil}
      colour={bannerColour(warband.dice_color)}
      sigilColour={raised.sigilColour}
      variant={variant}
      label={canEdit ? undefined : `${warband.name}'s banner`}
      className="h-full w-auto"
    />
  ) : (
    <span className="flex h-full items-center gap-2 text-faint">
      <EmptyBanner variant={variant} />
      <span className="text-xs font-bold uppercase tracking-[0.12em] text-accent-text">
        Raise your banner
      </span>
    </span>
  );
  if (!canEdit) return <div className={className}>{drawn}</div>;
  return (
    <>
      <button
        type="button"
        aria-label={raised ? "Change your banner" : "Raise your banner"}
        onClick={() => setEditing(true)}
        className={cn(
          "block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !raised && "opacity-80 hover:opacity-100",
          className
        )}
      >
        {drawn}
      </button>
      {editing ? (
        <HeraldryDialog open onOpenChange={setEditing} warband={warband} onSaved={onSaved} />
      ) : null}
    </>
  );
}
