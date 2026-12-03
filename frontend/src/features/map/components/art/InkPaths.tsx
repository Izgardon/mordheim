import type { Ink } from "../../art/pen";
import { INK_STYLES } from "./ink-styles";

/** Some of the drawing's inks, in the order given, each one path (or two with its pattern). */
export default function InkPaths({
  inks,
  names,
}: {
  inks: Partial<Record<Ink, string>>;
  names: readonly Ink[];
}) {
  return (
    <>
      {names.map((name) => {
        const d = inks[name];
        if (!d) return null;
        return INK_STYLES[name].map((style, i) => <path key={`${name}-${i}`} d={d} {...style} />);
      })}
    </>
  );
}
