import { GameIcon, type GameIconName } from "@/components/ui/game-icons";
import { Odometer } from "@/components/ui/odometer";
import { FIT_VALUE, useFitRow } from "@/lib/use-fit-row";
import { cn } from "@/lib/utils";

/** One figure of the facts band: Rating, Gold, Units, Record, a workshop's Cost. */
export type FactTotal = {
  label: string;
  icon: GameIconName;
  value: string | number;
  /** The smaller part after the value: "gc", "of 15". */
  unit?: string;
  hint: string;
  /** Opens its window; a total with none (a workshop's cost) is plain text. */
  onClick?: () => void;
};

const COLUMNS = { 3: "grid-cols-3", 4: "grid-cols-4" } as const;

/**
 * A total's value, opening its window: on one line, at the size the row shares (`useFitRow`),
 * its unit smaller.
 */
function StatValue({ label, value, unit, hint, onClick }: FactTotal) {
  const fit = { [FIT_VALUE]: "" };
  const look =
    "block w-full overflow-hidden whitespace-nowrap text-left font-display text-[26px] font-bold text-head";
  const shown = (
    <>
      <Odometer value={value} />{" "}
      {unit ? <span className="text-[0.5em] font-semibold text-faint">{unit}</span> : null}
    </>
  );
  if (!onClick) {
    return (
      <span {...fit} className={look}>
        {shown}
      </span>
    );
  }
  return (
    <button
      {...fit}
      type="button"
      onClick={onClick}
      className={cn(look, "underline-offset-4 hover:underline")}
      aria-label={`${label} ${value}${unit ? ` ${unit}` : ""}: ${hint}`}
    >
      {shown}
    </button>
  );
}

/**
 * The warband's facts band (design E): an iron plate, its cells parted by iron rules (Forge), each
 * figure with its small icon, all on one line at the size the row shares.
 */
export default function FactsBand({ totals }: { totals: FactTotal[] }) {
  const row = useFitRow<HTMLDListElement>(
    26,
    totals.map((total) => `${total.value} ${total.unit ?? ""}`)
  );
  return (
    <dl
      ref={row}
      data-metal="plate"
      className={cn(
        "relative m-0 grid border-2 border-iron bg-fill-plate px-5 shadow-plate max-[960px]:px-2.5",
        "[&>div+div]:border-l [&>div+div]:border-iron [&>div+div]:pl-[18px] max-[960px]:[&>div+div]:pl-2.5",
        COLUMNS[totals.length === 3 ? 3 : 4]
      )}
    >
      {totals.map((total) => (
        <div
          key={total.label}
          className="flex min-w-0 flex-col gap-0.5 py-3.5 pr-3 max-[960px]:py-2.5 max-[960px]:pr-1.5"
        >
          <dt className="flex items-center gap-1.5 text-[11px] uppercase text-brass max-[960px]:text-[9.5px] max-[960px]:tracking-[0.1em]">
            <GameIcon name={total.icon} className="h-3.5 w-3.5 text-accent-text" />
            {total.label}
          </dt>
          <dd className="m-0 min-w-0">
            <StatValue {...total} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
