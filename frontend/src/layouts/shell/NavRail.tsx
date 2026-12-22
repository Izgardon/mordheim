import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Settings, UserRound } from "lucide-react";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { Gem, Lozenge } from "@/components/ui/gem";
import { cn } from "@/lib/utils";

import {
  campaignLinks,
  isAftermathPath,
  REFERENCE_SECTIONS,
  warbandLinks,
  type NavLink,
} from "./campaign-nav";

/** The room left past the current page's row when the rail scrolls to it. */
const RAIL_GAP = 24;
const ROW = "flex min-h-9 items-center gap-2.5 px-2.5 py-2 text-[15px] transition-colors";
const IDLE = "text-text2 hover:bg-raised hover:text-head";
// the current page: brass-lit, an ember bar on its edge, with its ember
const CURRENT =
  "bg-[linear-gradient(90deg,rgba(184,138,78,0.16),transparent_80%)] text-head shadow-[inset_2px_0_0_var(--ember)]";

function RailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-0.5">
      <h2 className="flex items-center gap-2 px-2.5 pb-1.5 text-[11px] uppercase text-brass">
        <Lozenge />
        {title}
      </h2>
      {children}
    </div>
  );
}

function RailLink({
  to,
  label,
  icon: Icon,
  current,
}: {
  to: string;
  label: string;
  icon?: NavLink["icon"];
  current: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={current ? "page" : undefined}
      className={cn(ROW, current ? CURRENT : IDLE)}
    >
      {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
      {label}
      {current ? <Gem className="ml-auto" /> : null}
    </Link>
  );
}

type NavRailProps = {
  campaign: CampaignSummary;
  userName: string;
  /** The dice, chat and notifications buttons (`CampaignTools`). */
  tools: ReactNode;
};

/**
 * The web shell's left rail (232 px, design E), under the web bar: campaign, tools, sections,
 * you. The campaign's All battles page is the overview's link, not the rail's (William, 29 Nov
 * 2026: "remove it from web nav, make sure there is a link in overview page on web"); your open
 * battle is the web bar's rejoin banner.
 */
export default function NavRail({ campaign, userName, tools }: NavRailProps) {
  const { pathname } = useLocation();
  const base = `/campaigns/${campaign.id}`;
  const to = (link: NavLink) => (link.path ? `${base}/${link.path}` : base);
  const isCurrent = (path: string) =>
    path
      ? pathname === `${base}/${path}` || pathname.startsWith(`${base}/${path}/`)
      : pathname === base;
  // The Aftermath belongs to your warband (its post-game), not to the battle.
  const onAftermath = isAftermathPath(pathname);

  // a short window scrolls the rail: the current page's row is brought into sight, and one already
  // in sight stays where it is
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const scroller = rail.current?.parentElement;
    const link = rail.current?.querySelector('[aria-current="page"]');
    if (!scroller || !link) return;
    const box = scroller.getBoundingClientRect();
    const row = link.getBoundingClientRect();
    if (row.bottom > box.bottom) scroller.scrollTop += row.bottom - box.bottom + RAIL_GAP;
    else if (row.top < box.top) scroller.scrollTop -= box.top - row.top + RAIL_GAP;
  }, [pathname]);

  return (
    <nav
      ref={rail}
      aria-label="Campaign"
      className="flex min-h-full flex-col gap-[22px] px-3.5 py-[22px]"
    >
      <div className="flex flex-col gap-1 px-2.5">
        <span className="text-[11px] uppercase tracking-[0.3em] text-brass">Mordheim</span>
        {/* plain: the web bar's Campaigns leads back to the list */}
        <span className="font-display text-[18px] font-bold leading-tight tracking-[0.03em] text-head">
          {campaign.name}
        </span>
        <span className="text-xs text-faint">
          {campaign.player_count} {campaign.player_count === 1 ? "player" : "players"}
        </span>
      </div>

      <div role="group" aria-label="Table tools" className="grid grid-cols-3 gap-1.5 px-2.5">
        {tools}
      </div>

      <RailSection title="Campaign">
        {campaignLinks(campaign).map((link) => (
          <RailLink
            key={link.path}
            to={to(link)}
            label={link.label}
            icon={link.icon}
            current={isCurrent(link.path)}
          />
        ))}
      </RailSection>

      <RailSection title="My warband">
        {warbandLinks(campaign).map((link) => (
          <RailLink
            key={link.path}
            to={to(link)}
            label={link.label}
            icon={link.icon}
            current={isCurrent(link.path) || (onAftermath && link.path === "warband")}
          />
        ))}
      </RailSection>

      {REFERENCE_SECTIONS.map((section) => (
        <RailSection key={section.title} title={section.title}>
          {section.links.map((link) => (
            <RailLink
              key={link.path}
              to={to(link)}
              label={link.label}
              icon={link.icon}
              current={isCurrent(link.path)}
            />
          ))}
        </RailSection>
      ))}

      <div className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3.5">
        <RailLink
          to={`${base}/account`}
          label={userName || "Account"}
          icon={UserRound}
          current={isCurrent("account")}
        />
        <RailLink
          to={`${base}/settings`}
          label="Settings"
          icon={Settings}
          current={isCurrent("settings")}
        />
      </div>
    </nav>
  );
}
