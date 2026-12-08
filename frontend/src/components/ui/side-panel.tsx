import { Surface } from "./surface";
import type { SurfaceProps } from "./surface-props";

/**
 * A drawer from the right on the web, a bottom sheet on a phone: where everything that creates or
 * edits opens (William, 7 Dec 2026: "on web we move as much into side bar forms instead of modals
 * as we can. edit/create things can be side bar etc"), and the long lists (the store, the stash).
 * Inside another surface it is a view pushed over that one.
 */
export function SidePanel(props: SurfaceProps) {
  return <Surface kind="side" {...props} />;
}
