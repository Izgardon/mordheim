import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import { GameIcon } from "@/components/ui/game-icons";
import { Banner } from "@/features/warbands/heraldry/Banner";
import { cn } from "@/lib/utils";

import type { Standing } from "./overview-data";

const TH =
  "whitespace-nowrap border-b border-border px-2.5 py-2.5 text-left text-[11px] font-bold uppercase tracking-[0.12em] text-brass";
const TD = "border-b border-line px-2.5 py-[11px]";
/** The Warband (type) column shows on a wide screen; narrower, the type sits under the warband's name. */
const WIDE = "hidden min-[1600px]:table-cell";
/** A header with the info lines' small icon in front. */
const HEAD_WITH_ICON = "inline-flex items-center gap-1.5";
const ICON = "h-3.5 w-3.5 text-accent-text";

/**
 * A warband's raised banner, small and hung beside its name (William, 6 Dec 2026: "would be cool to
 * have a small version of it in the campaign standings table"). While any row has one, a row without
 * keeps the same room empty, so the names line up; with none raised anywhere, no room at all.
 */
function RowBanner({ row, room }: { row: Standing; room: boolean }) {
  if (!room) return null;
  const banner = row.banner;
  return (
    <span
      className="flex h-7 w-4 shrink-0 justify-center"
      data-standing-banner={banner?.shape ?? ""}
    >
      {banner ? (
        <Banner
          shape={banner.shape}
          sigil={banner.sigil}
          colour={banner.colour}
          sigilColour={banner.sigilColour}
          className="h-7 w-4"
        />
      ) : null}
    </span>
  );
}

/**
 * The standings (design E), by warband rating: each warband links to its warband page (yours
 * opens your own), and your row is picked out. A table on the web that fits its column (a long
 * name wraps, and below 1600 px the type moves under the name), a list on a phone. Campaign points
 * sit beside the rating while the campaign has them on (William, 20 Nov 2026).
 */
export default function StandingsTable({
  rows,
  campaignId,
  userId,
  isMobile,
  showCampaignPoints = false,
}: {
  rows: Standing[];
  campaignId: number;
  userId: number | undefined;
  isMobile: boolean;
  /** The campaign has campaign points on (`enable_campaign_points`). */
  showCampaignPoints?: boolean;
}) {
  const href = (row: Standing) =>
    row.playerId === userId
      ? `/campaigns/${campaignId}/warband`
      : `/campaigns/${campaignId}/warbands/${row.warbandId}`;
  if (!rows.length) {
    return <p className="m-0 text-sm text-text2">No warbands raised yet.</p>;
  }
  const room = rows.some((row) => row.banner);

  if (isMobile) {
    return (
      <ol className="m-0 list-none border border-border bg-surface p-0">
        {rows.map((row, index) => {
          const you = row.playerId === userId;
          return (
            <li key={row.warbandId} className={index ? "border-t border-line" : undefined}>
              <Link
                to={href(row)}
                className={cn(
                  "flex min-h-14 items-center gap-2.5 px-3 py-2",
                  you && "bg-raised shadow-[inset_2px_0_0_var(--color-accent)]"
                )}
              >
                <span className="w-[18px] shrink-0 font-mono text-xs text-muted-foreground">
                  {row.rank}
                </span>
                <RowBanner row={row} room={room} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-display text-[15px] font-semibold text-head">
                    {row.warband}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {row.player} · {row.warbandType} · {row.record}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end font-mono text-sm text-ink">
                  <span className="flex items-center gap-1 font-bold">
                    <GameIcon name="rating" className={ICON} />
                    {row.rating}
                  </span>
                  {showCampaignPoints ? (
                    <span className="text-xs text-text2">{row.campaignPoints} CP</span>
                  ) : null}
                </span>
                <ChevronRight className="h-4 w-4 text-faint" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className="overflow-x-auto overscroll-x-contain border border-border bg-surface">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-raised">
            <th scope="col" className={cn(TH, "w-9 pl-4 pr-2")}>
              #
            </th>
            <th scope="col" className={TH}>
              Name
            </th>
            <th scope="col" className={TH}>
              Player
            </th>
            <th scope="col" className={cn(TH, WIDE)}>
              Warband
            </th>
            <th scope="col" className={cn(TH, "text-right")}>
              <span className={HEAD_WITH_ICON}>
                <GameIcon name="rating" className={ICON} />
                Rating
              </span>
            </th>
            {showCampaignPoints ? (
              <th scope="col" className={cn(TH, "text-right")}>
                <abbr title="Campaign points" className="no-underline">
                  CP
                </abbr>
              </th>
            ) : null}
            <th scope="col" className={cn(TH, "pr-4 text-right")}>
              <span className={HEAD_WITH_ICON}>
                <GameIcon name="record" className={ICON} />
                <abbr title="Won, drawn, lost" className="no-underline">
                  W/D/L
                </abbr>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const you = row.playerId === userId;
            return (
              <tr
                key={row.warbandId}
                className={cn(you && "bg-raised shadow-[inset_2px_0_0_var(--color-accent)]")}
              >
                <td className={cn(TD, "pl-4 pr-2 font-mono text-muted-foreground")}>{row.rank}</td>
                <td className={cn(TD, "break-words")}>
                  <div className="flex items-start gap-2.5">
                    <RowBanner row={row} room={room} />
                    <div className="min-w-0">
                      <Link
                        to={href(row)}
                        className="font-display text-base font-semibold text-head hover:text-accent-hi"
                      >
                        {row.warband}
                      </Link>
                      {you ? (
                        <span className="ml-2 whitespace-nowrap border border-accent-line px-1.5 py-px text-[11px] font-bold text-accent-hi">
                          You
                        </span>
                      ) : null}
                      <span className="block text-xs text-muted-foreground min-[1600px]:hidden">
                        {row.warbandType}
                      </span>
                    </div>
                  </div>
                </td>
                <td className={cn(TD, "text-text2")}>{row.player}</td>
                <td className={cn(TD, WIDE, "text-text2")}>{row.warbandType}</td>
                <td className={cn(TD, "whitespace-nowrap text-right font-mono font-bold text-ink")}>
                  {row.rating}
                </td>
                {showCampaignPoints ? (
                  <td className={cn(TD, "whitespace-nowrap text-right font-mono text-text2")}>
                    {row.campaignPoints}
                  </td>
                ) : null}
                <td className={cn(TD, "whitespace-nowrap pr-4 text-right font-mono text-text2")}>
                  {row.record}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
