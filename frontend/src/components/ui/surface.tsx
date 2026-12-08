import { Slot } from "@radix-ui/react-slot";

import { useMediaQuery } from "@/lib/use-media-query";

import { PHONE, useSurface, type SurfaceVariant } from "./surface-context";
import type { SurfaceProps } from "./surface-props";
import { SurfaceRoot } from "./surface-root";
import { SurfaceView } from "./surface-view";

/**
 * What a surface is on the web: a side panel (a form that creates or edits, a long list), a
 * modal (a short read, a confirm from a page) or a sheet (a phone's own, whatever the width).
 */
export type SurfaceKind = "side" | "modal" | "sheet";

/**
 * A surface (see `surface-context`): opened from a page it is its own frame, a drawer or a modal on
 * the web and a bottom sheet on a phone; opened inside another surface it is a view pushed over
 * that one, never a second dialog stacked on it.
 */
export function Surface({ kind, trigger, ...props }: SurfaceProps & { kind: SurfaceKind }) {
  const surface = useSurface();
  const isMobile = useMediaQuery(PHONE);
  const variant: SurfaceVariant =
    kind === "sheet" || isMobile ? "sheet" : kind === "side" ? "drawer" : "modal";
  const opener = trigger ? <Slot onClick={() => props.onOpenChange(true)}>{trigger}</Slot> : null;
  return (
    <>
      {opener}
      {surface ? (
        <SurfaceView surface={surface} {...props} />
      ) : (
        <SurfaceRoot variant={variant} {...props} />
      )}
    </>
  );
}
