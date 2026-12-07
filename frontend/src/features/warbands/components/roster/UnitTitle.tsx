import { ChipLabel } from "@/components/ui/chip";
import { UNIT_MARKER_ICONS, type UnitMarker } from "@/components/ui/game-icons";
import { cn } from "@/lib/utils";

import { isCreature, kindText, unitMarker, unitTypeLine, type RosterUnit } from "./unit-view";

const MARKER_LABELS: Partial<Record<UnitMarker, string>> = {
  leader: "Leader",
  blood_pact: "Blood pact",
};

/**
 * A roster card's title, which opens and closes it: its marker (William, 22 Nov 2026: "game icons
 * ... the leader's crown can move into that space and the rest have helmets") in its kind's metal,
 * a blood-pacted hired sword's drop in the danger red, beside the name (a group's count an iron tag
 * after it) and, under it, the type.
 */
export default function UnitTitle({
  entry,
  open,
  countText,
  onToggle,
}: {
  entry: RosterUnit;
  open: boolean;
  countText: string | null;
  onToggle: () => void;
}) {
  const metal = kindText(entry);
  const marker = unitMarker(entry);
  const Marker = UNIT_MARKER_ICONS[marker];
  // the leader's crown and a blood pact's drop say something the card shows nowhere else
  const label = MARKER_LABELS[marker];
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex min-w-0 items-center gap-2.5 text-left"
    >
      <Marker
        focusable="false"
        data-marker={marker}
        className={cn("h-5 w-5 shrink-0", marker === "blood_pact" ? "text-danger" : metal)}
        {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-[19px] font-semibold leading-tight text-head max-[960px]:text-[17px]">
          {entry.unit.name}
          {countText ? (
            // a group's models, an iron tag beside its name
            <span className="inline-flex min-h-[22px] items-center border border-iron-hi bg-fill-iron px-1.5 font-mono text-[13px] font-semibold leading-none text-text2 shadow-key">
              {countText}
            </span>
          ) : null}
          {isCreature(entry) ? (
            // its paw is the marker already
            <ChipLabel className="min-h-0 px-1.5 py-px text-[11px]">Creature</ChipLabel>
          ) : null}
        </span>
        <span className={cn("text-[13px] leading-tight", metal)}>{unitTypeLine(entry)}</span>
      </span>
    </button>
  );
}
