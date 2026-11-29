import { Link } from "react-router-dom";
import { ChevronRight, Swords } from "lucide-react";

/**
 * The web overview's row to the All battles page, beside the campaign rules and scenarios: the
 * rail no longer leads there (William, 29 Nov 2026: "remove it from web nav, make sure there is a
 * link in overview page on web").
 */
export default function AllBattlesLink({ campaignId }: { campaignId: number }) {
  return (
    <section aria-label="All battles">
      <Link
        to={`/campaigns/${campaignId}/battles`}
        className="flex min-h-[52px] items-center gap-2.5 border-y border-line px-1 text-left no-underline"
      >
        <Swords aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-text" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.08em] text-accent-text">
            All battles
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </section>
  );
}
