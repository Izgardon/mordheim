import type { ReactNode } from "react";

import { CARD_LINE } from "@/components/ui/entry-text";
import { GameIcon, type GameIconName } from "@/components/ui/game-icons";
import { cn } from "@/lib/utils";
import type { Item } from "@/features/items/types/item-types";

import { countedNames } from "./counted-names";
import { spellSections } from "./spell-sections";
import { sectionIconColour } from "./UnitSectionLabel";
import { boxRows, type RosterUnit } from "./unit-view";

/** A closed card's line: its kind's icon (named for screen readers and on hover) and its names. */
export type UnitLine = { label: string; icon: GameIconName; names: string[] };

/**
 * What a closed card lists under the profile (William, 8 Nov 2026: "show all the items, skills,
 * spells, boons/banes in lists like the items are now"): a line for each kind he has any of, a
 * group's items being what each member carries.
 */
export function unitLines(entry: RosterUnit, itemName: (item: Item) => string): UnitLine[] {
  const lists = boxRows(entry);
  const lines: UnitLine[] = [
    // two of one item read once, counted, as the printed roster has them ("Sword ×2")
    { label: "Items", icon: "items", names: countedNames(lists.items.map(itemName)) },
    { label: "Skills", icon: "skills", names: lists.skills.map((skill) => skill.name) },
    ...spellSections(lists.spells, 0, false).map((section) => ({
      label: section.label,
      icon: "spells" as const,
      names: section.spells.map((spell) => spell.name),
    })),
    {
      label: "Specials",
      icon: "specials",
      names: lists.specials.map((special) => special.name),
    },
  ];
  return lines.filter((line) => line.names.length > 0);
}

/**
 * The line's caption: its kind's icon, the open card's, set on the text's baseline and hung out to
 * the left, so a long line's next row lines up with its first name and not under the icon.
 */
const CAPTION = "inline-block w-[22px] indent-0 align-[-2px]";
const LINE = cn("m-0 min-w-0 flex-1 break-words pl-[22px] -indent-[22px] text-text2", CARD_LINE);
/** The medal's box, pinned to the card's bottom right corner (the card is its positioned box). */
const CORNER = "absolute bottom-1.5 right-1.5 flex empty:hidden";
/** While it holds one, the lines stand tall enough for his XP, a clear gap and the medal's box. */
const LINES = "group/lines flex flex-col gap-0.5 has-[[data-medal]:not(:empty)]:min-h-[58px]";
/** The room the medal takes from a last line under the XP's, there only while it holds one. */
const ROOM =
  "hidden w-[25px] shrink-0 self-stretch group-has-[[data-medal]:not(:empty)]/lines:block";
const XP_TEXT = cn("ml-auto shrink-0 whitespace-nowrap font-mono text-muted-foreground", CARD_LINE);

/**
 * A closed card's lists, one line per kind captioned by its icon (William, 8 Nov 2026: "instead
 * of saying items, skills etc for their row titles, lets just use the icons we have for them"),
 * wrapping when long, with his XP at the first line's right edge on every card and `corner` (his
 * medal count) in the card's bottom right corner under it, never beside it, a clear gap between the
 * two (William, 11 Dec 2026: "put it under the xp line, bottom right corner"; 26 Dec 2026: "each
 * one is different ... should have more space between the medals and xp"). A group's loadout cost is
 * on the open card (William, 8 Nov 2026: "can remove the loadout line on henchmen cards").
 */
export default function UnitLines({
  entry,
  itemName,
  xpText,
  corner,
}: {
  entry: RosterUnit;
  itemName: (item: Item) => string;
  xpText: string;
  /** The bottom right corner, under his XP: the medal counting his accolades. */
  corner?: ReactNode;
}) {
  const lines = unitLines(entry, itemName);
  const xp = <span className={XP_TEXT}>{xpText}</span>;
  // Pinned to the card's corner however tall the card stands (a grid row can stretch it); a last
  // line under the XP's leaves it room, so it never overlaps a word.
  const medal = corner ? (
    <span data-medal="" className={CORNER}>
      {corner}
    </span>
  ) : null;
  const room = <span aria-hidden="true" className={ROOM} />;
  if (!lines.length) {
    return (
      <div className={LINES}>
        {xp}
        {medal}
      </div>
    );
  }
  const last = lines.length - 1;
  return (
    <div className={LINES}>
      {lines.map((line, index) => (
        <div key={line.label} className="flex items-baseline gap-4">
          <p className={LINE}>
            <span className={CAPTION} title={line.label}>
              <GameIcon
                name={line.icon}
                className={cn("h-3.5 w-3.5", sectionIconColour(line.icon))}
              />
              <span className="sr-only">{line.label}</span>
            </span>
            {line.names.join(", ")}
          </p>
          {index === 0 ? xp : null}
          {index > 0 && index === last ? room : null}
        </div>
      ))}
      {medal}
    </div>
  );
}
