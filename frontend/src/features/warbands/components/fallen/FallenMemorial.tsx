import { formatDate } from "@/lib/dates";

import { AccoladeShelf } from "../roster/AccoladeMedals";
import type { FallenUnit } from "../../types/fallen-types";
import { formatXp } from "../roster/unit-view";

const LABEL = "text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground";

function Facts({ unit }: { unit: FallenUnit }) {
  const facts: [string, string][] = [
    ["Battles fought", String(unit.battles_fought)],
    ["Out of actions", String(unit.taken_out)],
    ["XP", formatXp(unit.xp)],
  ];
  if (unit.died_at) facts.push(["Died", formatDate(unit.died_at)]);
  return (
    <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-3">
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className={LABEL}>{label}</dt>
          <dd className="m-0 font-display text-lg font-bold text-head">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function List({ title, items, empty }: { title: string; items: string[]; empty?: string }) {
  if (!items.length && !empty) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <span className={LABEL}>{title}</span>
      {items.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
          {items.map((item, index) => (
            <li key={`${item}-${index}`} className="text-[13px] text-ink">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-[13px] text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

/**
 * One fallen unit's memorial, opened from his row on the Fallen tab (read only): how he died in
 * the server's words, what he did (battles, out of actions, XP), his accolades, whom he killed,
 * his advances and his injuries.
 */
export default function FallenMemorial({
  unit,
  campaignId,
  accolades = true,
}: {
  unit: FallenUnit;
  campaignId: number;
  /** The campaign has accolades on: his medals under his facts. */
  accolades?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="m-0 text-sm text-ink">{unit.death}</p>
      <Facts unit={unit} />
      {accolades ? (
        <AccoladeShelf
          accolades={unit.accolades}
          name={unit.name}
          seed={unit.key}
          campaignId={campaignId}
        />
      ) : null}
      <List title="Kills" items={unit.killed} empty="None" />
      <List title="Advances" items={unit.advances} />
      <List title="Injuries" items={unit.injuries} />
    </div>
  );
}
