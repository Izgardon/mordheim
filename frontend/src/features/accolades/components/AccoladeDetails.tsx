import { Link } from "react-router-dom";

import { earnedText, type ShownAccolade } from "../accolade-view";
import Medal from "./Medal";

/**
 * What each accolade is, and when and where he earned it, each battle linked to its record (the
 * sheet or popover a medal opens).
 */
export default function AccoladeDetails({
  accolades,
  seed,
  campaignId,
}: {
  accolades: ShownAccolade[];
  /** His key: the medals' wear. */
  seed: string;
  campaignId: number;
}) {
  return (
    <ul className="m-0 flex max-h-[60vh] list-none flex-col overflow-y-auto overscroll-contain p-0">
      {accolades.map(({ accolade, count, earned }) => (
        <li
          key={accolade.code}
          className="grid grid-cols-[36px_minmax(0,1fr)] gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0"
        >
          <Medal
            tier={accolade.tier}
            theme={accolade.theme}
            icon={accolade.icon}
            seed={`${accolade.code}:${seed}`}
            count={count}
            className="h-[50px] w-9"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-display text-[15px] font-semibold leading-tight text-head">
              {accolade.name}
              {count > 1 ? <span className="ml-1.5 font-mono text-[13px]">×{count}</span> : null}
            </span>
            <span className="text-[13px] text-text2">{accolade.line}</span>
            <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-0.5 p-0 text-[12px] text-muted-foreground">
              {earned.map((time, index) => (
                <li key={`${time.at}-${index}`}>
                  {time.battle_id && campaignId ? (
                    <Link
                      to={`/campaigns/${campaignId}/battles?battle=${time.battle_id}`}
                      className="text-accent-text hover:underline"
                    >
                      {earnedText(time)}
                    </Link>
                  ) : (
                    earnedText(time)
                  )}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
