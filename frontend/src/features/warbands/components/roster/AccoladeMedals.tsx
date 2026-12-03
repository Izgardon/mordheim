import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import {
  STACK_SHOWN,
  shownAccolades,
  type ShownAccolade,
} from "@/features/accolades/accolade-view";
import AccoladeDetails from "@/features/accolades/components/AccoladeDetails";
import Medal from "@/features/accolades/components/Medal";
import type { UnitAccolade } from "@/features/accolades/types";

import BadgePopover from "./BadgePopover";

type MedalsProps = {
  accolades: UnitAccolade[] | undefined;
  /** Whose they are: the sheet's title. */
  name: string;
  /** His key ("hero:12"): each medal's wear. */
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
 * A collapsed card's accolades (William, 3 Dec 2026): the small medals overlapping in a stack, gold
 * first, the first six then "+N", opening every one with when and where he earned it.
 */
export function AccoladeStack({ accolades, name, seed, campaignId, align = "start" }: MedalsProps) {
  const shown = shownAccolades(accolades, useAccoladeRegistry());
  if (!shown.length) return null;
  const more = shown.length - STACK_SHOWN;
  const names = shown.map((entry) => entry.accolade.name).join(", ");
  return (
    <BadgePopover
      kicker="Accolades"
      name={name}
      label={`Accolades: ${names}`}
      align={align}
      bare
      badge={
        <span className="flex items-end pl-2.5">
          {shown.slice(0, STACK_SHOWN).map((entry) => (
            <span key={entry.code} className="-ml-2.5 drop-shadow-[-2px_1px_2px_rgba(0,0,0,0.45)]">
              {medal(entry, seed, "h-[42px] w-[30px]")}
            </span>
          ))}
          {more > 0 ? (
            <span className="ml-2 self-center border border-line px-1.5 font-mono text-xs text-muted-foreground">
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
 * An open card's accolades (and a memorial's): each medal with its name, opening what it is and
 * when and where he earned it.
 */
export function AccoladeShelf({ accolades, name, seed, campaignId, align = "start" }: MedalsProps) {
  const shown = shownAccolades(accolades, useAccoladeRegistry());
  if (!shown.length) return null;
  return (
    <section aria-label={`Accolades of ${name}`} className="flex flex-col gap-1.5">
      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
        Accolades
      </span>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-3 gap-y-2 p-0">
        {shown.map((entry) => (
          <li key={entry.code} className="min-w-0">
            <BadgePopover
              kicker="Accolade"
              name={name}
              label={`${entry.accolade.name}${entry.count > 1 ? ` ×${entry.count}` : ""}: what it is`}
              align={align}
              bare
              badge={
                <>
                  {medal(entry, seed, "h-11 w-8 shrink-0")}
                  <span className="min-w-0 text-[13px] font-semibold leading-tight">
                    {entry.accolade.name}
                    {entry.count > 1 ? (
                      <span className="ml-1 font-mono text-xs">×{entry.count}</span>
                    ) : null}
                  </span>
                </>
              }
            >
              <AccoladeDetails accolades={[entry]} seed={seed} campaignId={campaignId} />
            </BadgePopover>
          </li>
        ))}
      </ul>
    </section>
  );
}
