import { Link } from "react-router-dom";

import { Card } from "@/components/ui/card";
import { ENTRY_SUB, ENTRY_TITLE } from "@/components/ui/entry-text";
import { cn } from "@/lib/utils";

import type { RivalWarband, WarbandRivals } from "../../types/warband-types";

type Tally = { taken_out: number; dead: number };

/** "Took out 12 of ours · 3 dead": the deaths only when there were some. */
const tally = (line: string, { dead }: Tally) => (dead ? `${line} · ${dead} dead` : line);
const ofOurs = (rival: Tally) => tally(`Took out ${rival.taken_out} of ours`, rival);
const ofTheirs = (rival: RivalWarband) => tally(`We took out ${rival.taken_out} of theirs`, rival);

function Line({
  label,
  name,
  to,
  detail,
}: {
  label: string;
  name: string;
  to: string;
  detail: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-display text-[11px] uppercase tracking-[0.12em] text-accent">
        {label}
      </span>
      <Link to={to} className={cn(ENTRY_TITLE, "w-fit hover:underline")}>
        {name}
      </Link>
      <span className={cn(ENTRY_SUB, "text-sm")}>{detail}</span>
    </div>
  );
}

/**
 * The warband's rivals over the campaign, heading its Battles tab (William, 16 Dec 2026): its
 * Arch-enemy (the warband that took out the most of its models), the Butcher (the enemy unit that
 * took out the most) and its Favourite victims (the warband it took out the most of), ranked by
 * out of actions with the deaths beside, as the server counts them. Nothing until there is one.
 */
export default function Rivals({
  campaignId,
  rivals,
}: {
  campaignId: number;
  rivals: WarbandRivals;
}) {
  const { arch_enemy: enemy, butcher, victims } = rivals;
  if (!enemy && !butcher && !victims) return null;
  const page = (warband: number) => `/campaigns/${campaignId}/warbands/${warband}`;
  return (
    <Card
      as="section"
      aria-label="Rivals"
      className="grid gap-4 p-4 sm:grid-cols-3 max-[960px]:p-3.5"
    >
      {enemy ? (
        <Line
          label="Arch-enemy"
          name={enemy.name}
          to={page(enemy.warband_id)}
          detail={ofOurs(enemy)}
        />
      ) : null}
      {butcher ? (
        <Line
          label="Butcher"
          name={butcher.type ? `${butcher.name} (${butcher.type})` : butcher.name}
          to={page(butcher.warband_id)}
          detail={`${butcher.warband_name} · ${ofOurs(butcher)}`}
        />
      ) : null}
      {victims ? (
        <Line
          label="Favourite victims"
          name={victims.name}
          to={page(victims.warband_id)}
          detail={ofTheirs(victims)}
        />
      ) : null}
    </Card>
  );
}
