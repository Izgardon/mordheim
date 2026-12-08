import { Surface } from "./surface";
import type { SurfaceProps } from "./surface-props";

/**
 * A modal in the middle on the web, a bottom sheet on a phone: kept for a short read or a choice
 * raised from a page (a header window, a battle's round, who won). Anything that creates or edits
 * is a `SidePanel`. Inside another surface it is a view pushed over that one.
 */
export function ModalSheet(props: SurfaceProps) {
  return <Surface kind="modal" {...props} />;
}
