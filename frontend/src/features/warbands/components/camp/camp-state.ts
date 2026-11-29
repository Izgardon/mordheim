import type { CampState } from "./camp-types";

const idOf = (unitKey: string) => Number(unitKey.split(":")[1]);

/**
 * Each hired sword's upkeep at camp: due, paid (a tick), or gone (let go, or dismissed since), with
 * the gold and the resource lines the draft holds and his upkeep fee (what pays each resource).
 */
export function upkeepLines(camp: CampState) {
  return Object.entries(camp.draft.upkeep.entries)
    .filter(([key]) => !camp.draft.unit_results[key]?.dead)
    .map(([key, entry]) => {
      const sword = camp.hirelings.find((unit) => unit.id === idOf(key));
      const status = !sword ? "gone" : entry.paid ? "paid" : "due";
      const cost = entry.cost ?? 0;
      return {
        key,
        id: idOf(key),
        name: entry.unit_name,
        cost,
        entry,
        fee: sword?.upkeep_fee,
        status,
      };
    });
}

export type UpkeepLine = ReturnType<typeof upkeepLines>[number];

/** "20 gc and 1 Wyrdstone": what the lines still due ask. */
export function dueText(lines: UpkeepLine[]) {
  const due = lines.filter((line) => line.status === "due");
  const gold = due.reduce((sum, line) => sum + line.cost, 0);
  const kinds = due.flatMap((line) =>
    (line.entry.resources ?? [])
      .filter((resource) => resource.resource_id !== null && resource.amount > 0)
      .map((resource) => `${resource.amount} ${resource.resource}`)
  );
  return [gold || !kinds.length ? `${gold} gc` : "", ...kinds].filter(Boolean).join(" and ");
}

/** What the aftermath's last step charges in upkeep: every hired sword still on the roster, ticked or not. */
export const upkeepCharged = (camp: CampState) =>
  upkeepLines(camp)
    .filter((line) => line.status !== "gone")
    .reduce((sum, line) => sum + line.cost, 0);
