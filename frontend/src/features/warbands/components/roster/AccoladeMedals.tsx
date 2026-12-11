import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import { shownAccolades, type ShownAccolade } from "@/features/accolades/accolade-view";
import AccoladeDetails from "@/features/accolades/components/AccoladeDetails";
import AccoladeHistory from "@/features/accolades/components/AccoladeHistory";
import Medal from "@/features/accolades/components/Medal";
import MedalCount from "@/features/accolades/components/MedalCount";
import type { UnitAccolade } from "@/features/accolades/types";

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

function medal(shown: ShownAccolade, seed: string, className: string) {
  const { accolade } = shown;
  return (
    <Medal
      tier={accolade.tier}
      theme={accolade.theme}
      icon={accolade.icon}
      seed={`${accolade.code}:${seed}`}
      count={shown.count}
      className={className}
    />
  );
}

/**
 * A collapsed card's accolades (William, 11 Dec 2026: "just show a medal box on minimised card that
 * can be clicked to see them all as now. maybe just a generic medal with a number inside saying how
 * many they have"): one medal counting every medal he holds, opening them all with when and where
 * he earned each, in a flat bordered box (William, 11 Dec 2026: "in more of a button box, can be
 * flat just a border really") in the card's bottom right under his XP (`UnitAccolades`).
 */
export function AccoladeCount({ accolades, name, seed, campaignId, align = "start" }: MedalsProps) {
  const shown = shownAccolades(accolades, useAccoladeRegistry());
  if (!shown.length) return null;
  const total = shown.reduce((sum, entry) => sum + entry.count, 0);
  const names = shown.map((entry) => entry.accolade.name).join(", ");
  return (
    <BadgePopover
      kicker="Accolades"
      name={name}
      label={`Accolades: ${names}`}
      align={align}
      bare
      badge={
        <span className="flex h-7 items-center border border-line px-1.5 hover:border-strong">
          <MedalCount count={total} className="h-6 w-[19px]" />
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
