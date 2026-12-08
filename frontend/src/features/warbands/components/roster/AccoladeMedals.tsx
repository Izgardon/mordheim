import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import {
  STACK_SHOWN,
  shownAccolades,
  type ShownAccolade,
} from "@/features/accolades/accolade-view";
import AccoladeDetails from "@/features/accolades/components/AccoladeDetails";
import AccoladeHistory from "@/features/accolades/components/AccoladeHistory";
import Medal from "@/features/accolades/components/Medal";
import type { UnitAccolade } from "@/features/accolades/types";
import { cn } from "@/lib/utils";

import BadgePopover from "./BadgePopover";

type MedalsProps = {
  accolades: UnitAccolade[] | undefined;
  /** Whose they are: the sheet's title. */
  name: string;
  /** His key ("hero:12"): each medal's weathering. */
  seed: string;
  campaignId: number;
  align?: "start" | "end";
};

/** A drape's medals: a touch smaller and closer on a phone, where the card's head is narrow. */
const HANG_SIZE = "block h-[37px] w-[22px] max-[960px]:h-[34px] max-[960px]:w-5";
const HANG_OVERLAP = "-ml-1.5 max-[960px]:-ml-2";

type StackProps = MedalsProps & {
  /** Hung from a card's top edge on long ribbons, rather than standing in a row. */
  hang?: boolean;
};

function medal(shown: ShownAccolade, seed: string, className: string, long = false) {
  const { accolade } = shown;
  return (
    <Medal
      tier={accolade.tier}
      theme={accolade.theme}
      icon={accolade.icon}
      seed={`${accolade.code}:${seed}`}
      count={shown.count}
      ribbon={long ? "long" : "short"}
      className={className}
    />
  );
}

/**
 * A collapsed card's accolades (William, 3 Dec 2026): the small medals overlapping, gold first and
 * on top, the first six then "+N", one button opening every one with when and where he earned it.
 * The card hangs them from its top edge (`UnitAccolades`); a henchman's line holds his in the row.
 */
export function AccoladeStack({
  accolades,
  name,
  seed,
  campaignId,
  align = "start",
  hang = false,
}: StackProps) {
  const shown = shownAccolades(accolades, useAccoladeRegistry());
  if (!shown.length) return null;
  const more = shown.length - STACK_SHOWN;
  const names = shown.map((entry) => entry.accolade.name).join(", ");
  const stacked = shown.slice(0, STACK_SHOWN);
  return (
    <BadgePopover
      kicker="Accolades"
      name={name}
      label={`Accolades: ${names}`}
      align={align}
      bare
      badge={
        <span data-medal-stack className="flex items-start">
          {stacked.map((entry, index) => (
            <span
              key={entry.code}
              data-accolade={entry.code}
              className={cn("relative", index > 0 && (hang ? HANG_OVERLAP : "-ml-1.5"))}
              style={{ zIndex: stacked.length - index }}
            >
              {medal(entry, seed, hang ? HANG_SIZE : "block h-[31px] w-[22px]", hang)}
            </span>
          ))}
          {more > 0 ? (
            <span
              className={cn(
                "ml-1 self-end font-mono text-[11px] leading-none text-muted-foreground",
                hang ? "mb-2" : "mb-1.5"
              )}
            >
              +{more}
            </span>
          ) : null}
        </span>
      }
    >
      <AccoladeDetails accolades={shown} seed={seed} campaignId={campaignId} />
    </BadgePopover>
  );
}

/**
 * An open card's accolades (and a memorial's, and a henchman's line): every medal in a line, each
 * opening its own sheet (William, 4 Dec 2026: "all medals in a line which are clickable which opens
 * the bottom modal with title and description and number of times with history").
 */
export function AccoladeLine({
  accolades,
  name,
  seed,
  campaignId,
  align = "start",
  heading = true,
}: MedalsProps & { heading?: boolean }) {
  const shown = shownAccolades(accolades, useAccoladeRegistry());
  if (!shown.length) return null;
  return (
    <section aria-label={`Accolades of ${name}`} className="flex flex-col gap-1.5">
      {heading ? (
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
          Accolades
        </span>
      ) : null}
      <ul className="m-0 flex list-none flex-wrap items-start gap-x-1.5 gap-y-1 p-0">
        {shown.map((entry) => (
          <li key={entry.code} data-accolade={entry.code}>
            <BadgePopover
              kicker={name}
              name={entry.accolade.name}
              label={`${entry.accolade.name}${entry.count > 1 ? ` ×${entry.count}` : ""}`}
              align={align}
              bare
              titled
              badge={
                <span className="relative">
                  {medal(
                    { ...entry, count: 1 },
                    seed,
                    heading ? "block h-11 w-8" : "block h-9 w-[26px]"
                  )}
                  {entry.count > 1 ? (
                    <span className="absolute -right-1.5 bottom-0 font-mono text-[12px] font-bold leading-none text-title [text-shadow:0_0_2px_var(--color-page),0_0_2px_var(--color-page),0_1px_1px_var(--color-page)]">
                      ×{entry.count}
                    </span>
                  ) : null}
                </span>
              }
            >
              <AccoladeHistory entry={entry} campaignId={campaignId} />
            </BadgePopover>
          </li>
        ))}
      </ul>
    </section>
  );
}
