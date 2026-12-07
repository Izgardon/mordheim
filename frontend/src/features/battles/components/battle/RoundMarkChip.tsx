import { X } from "lucide-react";

import { ATTENTION_CHIP } from "@/components/ui/attention";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

import { ROUND_MARK_LABEL, type RoundMark } from "./round-marks";

/**
 * A model the new round stood up or knocked down (William, 7 Dec 2026): an ember chip naming it,
 * closed by its X. `compact` for a henchman's tile.
 */
export default function RoundMarkChip({
  mark,
  name,
  onDismiss,
  compact = false,
}: {
  mark: RoundMark;
  name: string;
  onDismiss: () => void;
  compact?: boolean;
}) {
  const label = ROUND_MARK_LABEL[mark];
  return (
    <div
      data-round-mark={mark}
      className={cn(
        "flex items-center justify-between gap-1 border font-semibold",
        ATTENTION_CHIP,
        compact ? "min-h-8 pl-1.5 text-[11px] leading-tight" : "min-h-9 pl-2.5 text-[13px]"
      )}
    >
      <span>{label}</span>
      <IconButton
        look="plain"
        aria-label={`Close ${label} on ${name}`}
        onClick={onDismiss}
        className={cn(
          "text-ember-hi",
          compact ? "h-8 w-7 [&_svg]:size-3.5" : "h-9 w-10 [&_svg]:size-4"
        )}
      >
        <X aria-hidden="true" />
      </IconButton>
    </div>
  );
}
