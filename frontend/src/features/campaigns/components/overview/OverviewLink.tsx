import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";

/**
 * One of the overview's rows to another page (the campaign rules, the scenarios, the encampments,
 * the map): its name on one line and nothing under it (William, 25 Nov 2026).
 */
export default function OverviewLink({
  to,
  label,
  icon: Icon,
  region = label,
}: {
  to: string;
  label: string;
  icon: LucideIcon;
  /** The row's accessible name, when it says more than its label. */
  region?: string;
}) {
  return (
    <section aria-label={region}>
      <Link
        to={to}
        className="flex min-h-[52px] items-center gap-2.5 px-4 text-left no-underline max-[960px]:min-h-11 max-[960px]:gap-2 max-[960px]:border-y max-[960px]:border-line max-[960px]:px-1"
      >
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-text" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.08em] text-accent-text max-[960px]:tracking-[0.06em] max-[359px]:whitespace-normal">
            {label}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </section>
  );
}
