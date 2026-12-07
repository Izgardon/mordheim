/**
 * A spell's difficulty as the first thing on its line (William, 7 Dec 2026: "spells in battle mode
 * can we make the DC more clear and pop more as thats the most important"): a brass-framed figure
 * ("7", or the book's word, "Auto"), nothing for a prayer or spell with none.
 */
export default function SpellDifficulty({ value }: { value: string }) {
  const numeric = /^\d+\+?$/.test(value);
  return (
    <span
      role="img"
      aria-label={`Difficulty ${value}`}
      className="flex min-h-12 w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 self-stretch border border-brass-dim bg-panel bg-fill-plate py-1 shadow-plate"
    >
      <span
        aria-hidden="true"
        className="text-[9px] uppercase leading-none tracking-[0.12em] text-brass"
      >
        DC
      </span>
      <span
        aria-hidden="true"
        className={
          numeric
            ? "font-mono text-[24px] font-bold leading-none text-brass-hi"
            : "text-[13px] font-bold leading-none text-brass-hi"
        }
      >
        {value}
      </span>
    </span>
  );
}

/** A spell's difficulty as the page shows it: its figure or word, "" for none. */
export const spellDifficulty = (value: string | number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).trim();
