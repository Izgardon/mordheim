import { cn } from "@/lib/utils";

export const STAT_KEYS = ["M", "WS", "BS", "S", "T", "W", "I", "A", "Ld", "Sv"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

type StatStripProps = {
  /** The profile; a missing value shows as a dash. */
  values: Partial<Record<StatKey, string | number>>;
  /** Cells to pick out, such as M and Sv while mounted. */
  highlighted?: ReadonlyArray<StatKey>;
  className?: string;
};

/**
 * The ten-cell profile (M WS BS S T W I A Ld Sv) under a unit's name, each figure in a well cut
 * into the iron (Forge); a written "2(2)" in smaller type.
 */
export function StatStrip({ values, highlighted = [], className }: StatStripProps) {
  return (
    <dl className={cn("grid grid-cols-10 gap-[3px] max-[960px]:gap-0.5", className)}>
      {STAT_KEYS.map((key) => {
        const on = highlighted.includes(key);
        const shown = values[key] ?? "–";
        return (
          <div
            key={key}
            data-highlighted={on || undefined}
            className={cn(
              "flex min-w-0 flex-col items-center border bg-fill-well pb-[5px] pt-1 shadow-[var(--shadow-well),0_1px_0_rgba(255,240,220,0.04)]",
              on ? "border-brass-dim" : "border-[#332c25]"
            )}
          >
            <dt
              className={cn(
                "text-[10px] font-bold tracking-[0.06em]",
                on ? "text-accent-text" : "text-faint"
              )}
            >
              {key}
            </dt>
            <dd
              className={cn(
                "m-0 max-w-full truncate font-mono font-bold leading-tight [font-size-adjust:none]",
                String(shown).length > 3
                  ? "text-[13px] leading-[23px]"
                  : "text-[19px] max-[960px]:text-[15px]",
                on ? "text-accent-hi" : "text-head"
              )}
            >
              {shown}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
