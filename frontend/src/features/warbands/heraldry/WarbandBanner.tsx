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
  /** Its size: the height it hangs at. */
  className?: string;
};

const RAISE = "Raise your banner";

/**
 * Where a banner would hang: an empty gilt rod over the banner's outline in dashes, with Raise your
 * banner written in it, or on a phone, where it hangs small, a plus.
 */
function EmptyBanner() {
  return (
    <span className="relative block h-full">
      <svg viewBox="-8 -14 136 234" aria-hidden="true" className="h-full w-auto text-brass-dim">
        <path
          d="M6 2H114V196L60 164 6 196Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="10 8"
          className="max-[960px]:[stroke-dasharray:16_12] max-[960px]:[stroke-width:5]"
        />
        <rect x="-1" y="-8" width="122" height="7" fill="var(--brass)" />
        <circle cx="-3" cy="-4.5" r="4.5" fill="var(--brass-hi)" />
        <circle cx="123" cy="-4.5" r="4.5" fill="var(--brass-hi)" />
        <path
          data-raise-plus=""
          d="M60 62v52M34 88h52"
          stroke="var(--brass)"
          strokeWidth="8"
          className="min-[961px]:hidden"
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center px-2.5 text-center text-[10px] font-semibold uppercase leading-tight tracking-[0.1em] text-accent-text max-[960px]:hidden">
        {RAISE}
      </span>
    </span>
  );
}

/**
 * A warband's banner on its page (heraldry, William, 6 Dec 2026: "Can we make it intuitive to add
 * your banner when on the page, it should then sit in your warband settings"): the banner it flies,
 * which its editors tap to change; while it flies none, a quiet empty rod reading Raise your banner
 * for them and nothing for anyone else. Both open the heraldry editor.
 */
export function WarbandBanner({ warband, canEdit, onSaved, className }: Props) {
  const [editing, setEditing] = useState(false);
  const raised = heraldryOf(warband);
  if (!raised && !canEdit) return null;

  const drawn = raised ? (
    <Banner
      shape={raised.shape}
      sigil={raised.sigil}
      colour={bannerColour(warband.dice_color)}
      sigilColour={raised.sigilColour}
      label={canEdit ? undefined : `${warband.name}'s banner`}
      className="h-full w-auto drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]"
    />
  ) : (
    <EmptyBanner />
  );
  if (!canEdit) {
    return (
      <div className={className} data-warband-banner="raised">
        {drawn}
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={raised ? "Change your banner" : RAISE}
        data-warband-banner={raised ? "raised" : "none"}
        onClick={() => setEditing(true)}
        className={cn(
          "block shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          !raised && "opacity-75 hover:opacity-100",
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
