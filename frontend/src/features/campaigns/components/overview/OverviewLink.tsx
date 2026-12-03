import { Link } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";

/** One of the overview's rows to another page (the Encampments, the campaign map): its name alone. */
export default function OverviewLink({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: LucideIcon;
}) {
  return (
    <section aria-label={label}>
      <Link
        to={to}
        className="flex min-h-[52px] items-center gap-2.5 border-y border-line px-1 text-left no-underline"
      >
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-text" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.08em] text-accent-text max-[359px]:whitespace-normal">
            {label}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </section>
  );
}
