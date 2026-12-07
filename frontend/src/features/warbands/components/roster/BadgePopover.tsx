import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { BottomSheet } from "@/components/ui/bottom-sheet";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-media-query";

import { BADGE } from "./badge-style";

/**
 * A badge on an open card that opens what it counts: a popover on the web, a sheet on a phone
 * (his Kills, his Advances, his accolades), headed alike: a small brass kicker over the name as its
 * title (William, 7 Dec 2026: "should the main title and the subtitle have the same font size").
 * `bare`: the trigger is its content alone (a medal).
 */
export default function BadgePopover({
  kicker,
  name,
  label,
  align = "end",
  badge,
  bare = false,
  titled = false,
  children,
}: {
  /** What the list is: "Kills", "Advances". */
  kicker: string;
  /** Whose it is: the sheet's title. */
  name: string;
  /** The badge's own name for a screen reader: "Kills: 3 taken out of action". */
  label: string;
  /** The side of the badge its web popover lines up with: its left edge on a card's left. */
  align?: "start" | "end";
  badge: ReactNode;
  bare?: boolean;
  /** `name` is what it opens, not whose (one accolade's sheet): the dialog is named by it alone. */
  titled?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 960px)");
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open || isMobile) return;
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => (event.key === "Escape" ? setOpen(false) : undefined);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open, isMobile]);

  return (
    <span ref={box} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen((current) => !current)}
        className={
          bare
            ? "inline-flex min-h-[30px] items-center gap-2 text-left text-ink hover:opacity-90"
            : cn(
                BADGE,
                "inline-flex items-center gap-1.5 border border-iron-hi bg-fill-iron font-bold text-head shadow-key hover:bg-fill-iron-hover [&_svg]:text-[#d8ccb4]"
              )
        }
      >
        {badge}
      </button>
      {open && isMobile ? (
        <BottomSheet open onOpenChange={setOpen} kicker={kicker} title={name}>
          {children}
        </BottomSheet>
      ) : open ? (
        <div
          role="dialog"
          aria-label={titled ? name : `${kicker} of ${name}`}
          className={cn(
            "absolute top-full z-30 mt-1 flex w-[min(24rem,80vw)] flex-col gap-2 border border-brass-deep bg-panel p-3 text-left bg-fill-plate shadow-float",
            align === "start" ? "left-0" : "right-0"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
                {kicker}
              </span>
              <span className="font-display text-[17px] font-semibold leading-tight text-head">
                {name}
              </span>
            </span>
            <IconButton
              aria-label="Close"
              look="plain"
              className="h-8 w-8"
              onClick={() => setOpen(false)}
            >
              <X aria-hidden="true" />
            </IconButton>
          </div>
          {children}
        </div>
      ) : null}
    </span>
  );
}
