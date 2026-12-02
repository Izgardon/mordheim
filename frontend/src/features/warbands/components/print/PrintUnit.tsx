import { STAT_KEYS } from "@/components/ui/stat-strip";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import type { Item } from "@/features/items/types/item-types";

import {
  isGroup,
  liveMembers,
  statValues,
  unitTypeLine,
  type RosterUnit,
} from "../roster/unit-view";
import { printLines, printXp } from "./print-lines";

const CELL = "border border-black px-1 py-0.5 text-center";

/** The ten-cell profile as a ruled table, the book's way. */
function Profile({ entry }: { entry: RosterUnit }) {
  const { values } = statValues(entry);
  return (
    <table className="w-full table-fixed border-collapse text-[11pt]">
      <thead>
        <tr>
          {STAT_KEYS.map((key) => (
            <th key={key} scope="col" className={`${CELL} text-[8pt] font-bold`}>
              {key}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {STAT_KEYS.map((key) => (
            <td key={key} className={`${CELL} font-mono font-bold`}>
              {values[key] ?? "–"}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** What he is: a group's type and how many it holds, a leader marked, a dead or missing unit said. */
function kindLine(entry: RosterUnit) {
  const type = unitTypeLine(entry);
  if (isGroup(entry)) {
    const count = liveMembers(entry.unit).length;
    return `${type} · ${count} ${count === 1 ? "model" : "models"}`;
  }
  const leader = entry.kind === "hero" && entry.unit.is_leader ? "Leader" : "";
  return [leader, type].filter(Boolean).join(" · ");
}

/**
 * One unit on the printed roster: name and what he is, the profile, a group's members, his
 * kit, skills, spells, rules and injuries, and his XP with the next advance. Never split across
 * two pages (`break-inside: avoid`).
 */
export default function PrintUnit({
  entry,
  campaign,
  itemName,
}: {
  entry: RosterUnit;
  campaign: CampaignSummary | null;
  itemName: (item: Item) => string;
}) {
  const xp = printXp(entry, campaign);
  const missing = entry.kind === "henchmen_group" ? 0 : (entry.unit.missing_games ?? 0);
  const members = isGroup(entry) ? liveMembers(entry.unit) : [];
  return (
    <article
      aria-label={entry.unit.name}
      className="flex break-inside-avoid flex-col gap-1.5 border-2 border-black p-2.5"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="m-0 font-display text-[14pt] font-bold leading-tight">{entry.unit.name}</h3>
        <span className="text-[9pt] font-semibold uppercase tracking-[0.06em]">
          {kindLine(entry)}
        </span>
      </header>
      <Profile entry={entry} />
      {members.length ? (
        <p className="m-0 text-[9.5pt]">
          <b>Models:</b>{" "}
          {members
            .map((member) =>
              member.missing_games ? `${member.name} (misses ${member.missing_games})` : member.name
            )
            .join(", ")}
        </p>
      ) : null}
      {printLines(entry, itemName).map((line) => (
        <p key={line.label} className="m-0 text-[9.5pt]">
          <b>{line.label}:</b> {line.text}
        </p>
      ))}
      {missing ? (
        <p className="m-0 text-[9.5pt]">
          <b>Misses {missing === 1 ? "the next game" : `the next ${missing} games`}</b>
        </p>
      ) : null}
      {xp ? <p className="m-0 border-t border-black pt-1 font-mono text-[9pt]">{xp}</p> : null}
    </article>
  );
}
