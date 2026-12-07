/** The joining words a title keeps small, unless one starts it. */
const SMALL = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with"]);

/**
 * A line in title case for display only, the data unchanged (William, 7 Dec 2026: "battle mode
 * unit type subtitle can we capitalise it"): each word's first letter up, "mercenary captain"
 * reading "Mercenary Captain", the joining words small ("Sister of Sigmar"), and a capital already
 * there kept. CSS's `capitalize` would raise the "of" too.
 */
export function titleCase(text: string): string {
  let first = true;
  return text.replace(/\S+/g, (word) => {
    const small = !first && SMALL.has(word.toLowerCase());
    if (/\p{L}/u.test(word)) first = false;
    return small ? word : word.replace(/\p{L}/u, (letter) => letter.toUpperCase());
  });
}
