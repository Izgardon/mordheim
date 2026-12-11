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
const LINE = cn("m-0 min-w-0 break-words pl-[22px] -indent-[22px] text-text2", CARD_LINE);
const XP_TEXT = cn("ml-auto shrink-0 whitespace-nowrap font-mono text-muted-foreground", CARD_LINE);

/**
 * A closed card's lists, one line per kind captioned by its icon (William, 8 Nov 2026: "instead
 * of saying items, skills etc for their row titles, lets just use the icons we have for them"),
 * wrapping when long, with his XP on the first line's right and `corner` (his medal count) under
 * it in the bottom right: beside the last line, or on a row of its own when the first is the last
 * (William, 11 Dec 2026: "put it under the xp line, bottom right corner"). A group's loadout cost is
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
  const own =
    corner && lines.length < 2 ? <div className="-mt-1 flex justify-end">{corner}</div> : null;
  if (!lines.length) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex">{xp}</div>
        {own}
      </div>
    );
  }
  const last = lines.length - 1;
  return (
    <div className="flex flex-col gap-0.5">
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
          {index > 0 && index === last && corner ? (
            // a touch taller than a line: drawn into the row's margins, so the card grows nothing
            <span className="-my-1 ml-auto shrink-0 self-center">{corner}</span>
          ) : null}
        </div>
      ))}
      {own}
    </div>
  );
}
