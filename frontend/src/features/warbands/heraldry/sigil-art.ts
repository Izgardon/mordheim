/**
 * A sigil's drawing on a 100 x 100 box: solid paths in one colour, holes cut by the even-odd rule,
 * and a few lines drawn as round strokes of the given width. Our own simple marks (heraldry,
 * William, 6 Dec 2026), never traced or copied art.
 */
export type SigilPath = {
  readonly d: string;
  readonly evenodd?: boolean;
  readonly stroke?: number;
};

export type SigilArt = {
  readonly name: string;
  /** More words the picker's search finds it by. */
  readonly words: string;
  readonly paths: readonly SigilPath[];
};
