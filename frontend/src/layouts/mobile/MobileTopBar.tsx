import type { ReactNode } from "react";

type MobileTopBarProps = {
  /** The small line above the title: the campaign's name. */
  kicker: string;
  title: string;
  /** The dice, chat and notifications buttons (`CampaignTools`). */
  tools: ReactNode;
};

/** The phone's top bar (design E): kicker and title on the left, the three tools on the right. */
export default function MobileTopBar({ kicker, title, tools }: MobileTopBarProps) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-iron bg-bar pb-2.5 shadow-[0_1px_0_rgba(184,138,78,0.14)] pl-4 pr-3 pt-[calc(env(safe-area-inset-top,0px)+0.625rem)]">
      <div className="flex min-w-0 flex-col gap-px">
        <span className="truncate text-[10.5px] uppercase tracking-[0.14em] text-brass">
          {kicker}
        </span>
        <h1 className="truncate font-display text-[19px] font-bold text-head">{title}</h1>
      </div>
      <div role="group" aria-label="Table tools" className="flex shrink-0 gap-1">
        {tools}
      </div>
    </header>
  );
}
