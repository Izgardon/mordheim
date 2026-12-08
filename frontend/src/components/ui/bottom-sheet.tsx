import { Surface } from "./surface";
import type { SurfaceProps } from "./surface-props";

/**
 * The phone's sheet from the bottom, whatever the width: for a phone's own layout (a unit's edit
 * form, the battle's tools). Inside another surface it is a view pushed over that one.
 */
export function BottomSheet(props: SurfaceProps) {
  return <Surface kind="sheet" {...props} />;
}
