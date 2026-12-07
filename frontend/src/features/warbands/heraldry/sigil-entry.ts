import type { IconType } from "react-icons";

/**
 * A sigil: a Game Icons charge (game-icons.net, CC BY 3.0, credited by `GameIconsCredit`) drawn
 * through `react-icons/gi` on its 512 x 512 box in `currentColor` (heraldry, William, 7 Dec 2026:
 * some of our own drawings "still look a bit off"), with its name and the words the picker finds it by.
 */
export type SigilEntry = {
  readonly name: string;
  /** More words the picker's search finds it by. */
  readonly words: string;
  readonly icon: IconType;
};
