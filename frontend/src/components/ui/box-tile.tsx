import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Its name in the entry's title colour and the line under it in brass italic (components/ui/entry-text.ts),
 * item, skill, special and spell: each with its own colour on its icon (William, 25 Nov 2026), set in a dark well
 * on an iron box (Forge);
 * beast: a mount, creature or pet in item form (accent; William, 25 Nov 2026: creatures and pets "stand out like the
 * mount does"), told apart by their icons;
 * pending: a pick an advance left; quiet: a plain rule.
 */
export type BoxTileKind = "item" | "beast" | "skill" | "special" | "spell" | "pending" | "quiet";

const KIND_STYLES: Record<BoxTileKind, { box: string; name: string; type: string; icon: string }> =
  {
    item: {
      box: "border-[#332c25] bg-fill-iron",
      name: "text-title",
      type: "italic text-subtitle",
      icon: "text-kind-item",
    },
    beast: {
      box: "border-accent-line bg-accent-soft bg-fill-iron",
      name: "text-accent-hi",
      type: "text-accent-text",
      icon: "text-accent-hi",
    },
    skill: {
      box: "border-[#332c25] bg-fill-iron",
      name: "text-title",
      type: "italic text-subtitle",
      icon: "text-kind-skill",
    },
    special: {
      box: "border-[#332c25] bg-fill-iron",
      name: "text-title",
      type: "italic text-subtitle",
      icon: "text-kind-special",
    },
    spell: {
      box: "border-[#332c25] bg-fill-iron",
      name: "text-title",
      type: "italic text-subtitle",
      icon: "text-kind-spell",
    },
    pending: {
      box: "border-dashed border-accent-line bg-transparent",
      name: "text-accent-text",
      type: "text-muted-foreground",
      icon: "text-accent-text",
    },
    quiet: {
      box: "border-[#332c25] bg-fill-iron",
      name: "text-title",
      type: "italic text-subtitle",
      icon: "text-muted-foreground",
    },
  };

type BoxTileProps = {
  name: string;
  /** The line under the name: an item's kind, a skill's list, a spell's lore. */
  type?: string;
  kind?: BoxTileKind;
  /** What the entry is, before its name (a game icon). */
  icon?: ReactNode;
  /** Selected (its detail is open): the border turns accent. */
  pressed?: boolean;
  /** Makes the tile a button that toggles `pressed`. */
  onClick?: () => void;
  className?: string;
};

/**
 * An item, skill, special or spell box in a unit's rows, told apart by icon and accent. At
 * most 200 px wide (William): a long name or second line ends in "…", the full text in its title.
 */
/** An opened box's panel border, in its kind's colour (William, 25 Nov 2026: "their trim colour on the expanded unit
 * card too"). */
export const BOX_TRIM: Record<BoxTileKind, string> = {
  item: "border-kind-item",
  beast: "border-accent-line",
  skill: "border-kind-skill",
  special: "border-kind-special",
  spell: "border-kind-spell",
  pending: "border-accent-line",
  quiet: "border-accent-line",
};

export function BoxTile({
  name,
  type,
  kind = "item",
  icon,
  pressed = false,
  onClick,
  className,
}: BoxTileProps) {
  const styles = KIND_STYLES[kind];
  const classes = cn(
    "flex min-h-12 min-w-[118px] max-w-[200px] items-center gap-2 border py-1.5 pl-1.5 pr-[11px] text-left shadow-[var(--shadow-bevel),0_2px_5px_rgba(0,0,0,0.45)]",
    styles.box,
    pressed && "border-brass bg-fill-tab-on",
    className
  );
  const content = (
    <>
      {icon ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-[34px] w-[34px] shrink-0 items-center justify-center border border-[#3a332b] bg-[radial-gradient(circle_at_50%_40%,#1f1b17,#0a0908_75%)] shadow-[inset_0_0_8px_#000] [&_svg]:h-[18px] [&_svg]:w-[18px]",
            styles.icon
          )}
        >
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col gap-px">
        {/* the book serif, not the carved capitals (William, 6 Dec 2026: "on unit cards on web, the
            text size for things like items skills etc seems too large and or bold"), at its own
            size whether the tile is a button (which drops the page's font-size-adjust) or not */}
        <span
          title={name}
          className={cn(
            "truncate text-[14px] font-semibold leading-tight [font-size-adjust:none]",
            styles.name
          )}
        >
          {name}
        </span>
        {type ? (
          <span
            title={type}
            className={cn(
              "truncate text-[12px] leading-tight [font-size-adjust:none]",
              styles.type
            )}
          >
            {type}
          </span>
        ) : null}
      </span>
    </>
  );

  return onClick ? (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      data-kind={kind}
      className={cn(
        classes,
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      )}
    >
      {content}
    </button>
  ) : (
    <div data-kind={kind} className={classes}>
      {content}
    </div>
  );
}
