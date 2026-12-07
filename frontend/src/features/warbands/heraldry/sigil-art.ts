/**
 * A sigil's drawing on a 100 x 100 box: one solid path in one colour, its details (eyes, feathers,
 * claws, the cuts in a mane) holes cut by the even-odd rule. Bold heraldic charges, our own
 * drawings (heraldry, William, 6 Dec 2026: "update the heraldry icons especially the animals"),
 * never traced or copied art.
 */
export type SigilArt = {
  readonly name: string;
  /** More words the picker's search finds it by. */
  readonly words: string;
  readonly d: string;
};
