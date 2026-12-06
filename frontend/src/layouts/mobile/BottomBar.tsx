import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import type { IconType } from "react-icons";

import { cn } from "@/lib/utils";

// -mt-px over the bar's top border and the bar's top padding moved inside: the current item's
// lit ground reaches the bar's top edge (William, 22 Nov 2026)
const ITEM =
  "-mt-px flex min-h-[52px] flex-col pt-[5px] items-center justify-center gap-[3px] text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&_svg]:size-5";

const itemClass = (current: boolean) =>
  cn(
    ITEM,
    current
      ? "font-bold text-head bg-[linear-gradient(90deg,rgba(184,138,78,0.16),transparent_80%)] shadow-[inset_2px_0_0_var(--ember)]"
      : "font-semibold text-muted-foreground"
  );

/**
 * The phone's five-item bar (Forge: an iron rail, the current item brass-lit with an ember bar on
 * its edge): the
 * bottom nav and the battle tools share it.
 */
export function BottomBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="grid grid-cols-5 border-t-2 border-iron bg-rail bg-[linear-gradient(180deg,#1a1714,#110f0d)] px-1.5 pb-2 shadow-[0_-1px_0_rgba(184,138,78,0.16)]"
    >
      {children}
    </nav>
  );
}

type ItemProps = { label: string; icon: LucideIcon | IconType; current?: boolean };

/** An item that goes to a page. */
export function BottomBarLink({
  label,
  icon: Icon,
  current = false,
  to,
}: ItemProps & { to: string }) {
  return (
    <Link to={to} aria-current={current ? "page" : undefined} className={itemClass(current)}>
      <Icon aria-hidden="true" />
      {label}
    </Link>
  );
}

/** An item that opens something (a sheet, the dice) or acts. */
export function BottomBarButton({
  label,
  icon: Icon,
  current = false,
  className,
  ...props
}: ItemProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-current={current ? "page" : undefined}
      className={cn(itemClass(current), "disabled:opacity-40", className)}
      {...props}
    >
      <Icon aria-hidden="true" />
      {label}
    </button>
  );
}
