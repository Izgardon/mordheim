import { Link } from "react-router-dom";

import { formatDate } from "@/lib/dates";

import type { ShownAccolade } from "../accolade-view";

/** "Earned once", "Earned 3 times". */
export function earnedCount(count: number) {
  return count === 1 ? "Earned once" : `Earned ${count} times`;
}

/**
 * One accolade's sheet (William, 4 Dec 2026: "title and description and number of times with
 * history"): what earns it, how many times he has, and each time's battle, linked to its record,
 * and date. The sheet's title is the accolade's name.
 */
export default function AccoladeHistory({
  entry,
  campaignId,
}: {
  entry: ShownAccolade;
  campaignId: number;
}) {
  const { accolade, count, earned } = entry;
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-text2">{accolade.line}</p>
      <p className="m-0 text-[13px] font-semibold text-ink">{earnedCount(count)}</p>
      <ul className="m-0 flex max-h-[50vh] list-none flex-col overflow-y-auto overscroll-contain p-0">
        {earned.map((time, index) => (
          <li
            key={`${time.at}-${index}`}
            className="flex items-baseline justify-between gap-3 border-t border-line py-2 text-[13px]"
          >
            {time.battle_number && time.battle_id && campaignId ? (
              <Link
                to={`/campaigns/${campaignId}/battles?battle=${time.battle_id}`}
                className="font-semibold text-accent-text hover:underline"
              >
                Battle {time.battle_number}
              </Link>
            ) : (
              <span className="text-muted-foreground">
                {time.battle_number ? `Battle ${time.battle_number}` : "No battle"}
              </span>
            )}
            <span className="font-mono text-xs text-muted-foreground">{formatDate(time.at)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
