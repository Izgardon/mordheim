import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { ATTENTION_CHIP } from "@/components/ui/attention";
import { IconButton } from "@/components/ui/icon-button";
import { whenAnimationEnds } from "@/lib/motion/play-once";
import { cn } from "@/lib/utils";

import { ROUND_MARK_LABEL, type RoundMark } from "./round-marks";

/** How long a round's mark stays before it fades by itself. */
export const MARK_HOLD_MS = 10_000;

/**
 * A model the new round stood up or knocked down (William, 7 Dec 2026): an ember chip naming it,
 * closed by its X, or fading by itself after ten seconds (William, 12 Dec 2026: "can the 'this
 * model just stood up' lines fade after 10 seconds"), which closes it for the round as the X does.
 * `compact` for a henchman's tile.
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
  const chip = useRef<HTMLDivElement>(null);
  const [fading, setFading] = useState(false);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useEffect(() => {
    const timer = window.setTimeout(() => setFading(true), MARK_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!fading || !chip.current) return;
    return whenAnimationEnds(chip.current, () => dismiss.current());
  }, [fading]);
  return (
    <div
      ref={chip}
      data-round-mark={mark}
      data-fading={fading || undefined}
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
