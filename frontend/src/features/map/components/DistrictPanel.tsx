import type { ReactNode } from "react";
import { X } from "lucide-react";

import { BottomSheet } from "@/components/ui/bottom-sheet";
import { SurfaceKicker } from "@/components/ui/surface-pane";
import {
  DirtyRegistry,
  useDirtyRegistry,
  useDiscardChanges,
} from "@/components/ui/discard-changes";
import { IconButton } from "@/components/ui/icon-button";

/**
 * An open district's panel: a bottom sheet on a phone; on the web a panel over the map's right
 * side, in the drawer's dress but not modal, so the map stays live beside it (another marker
 * opens that district in its place), as the map William pointed to does. Closing a long form with
 * changes asks first.
 */
export default function DistrictPanel({
  title,
  kicker,
  isMobile,
  onClose,
  children,
}: {
  /** Null: closed. */
  title: string | null;
  kicker: string;
  isMobile: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const registry = useDirtyRegistry();
  const discard = useDiscardChanges({ dirty: registry.dirty, onClose });
  const body = <DirtyRegistry value={registry.value}>{children}</DirtyRegistry>;
  if (isMobile) {
    return (
      <>
        <BottomSheet
          open={title !== null}
          onOpenChange={(open) => !open && discard.close()}
          kicker={kicker}
          title={title ?? ""}
        >
          {body}
        </BottomSheet>
        {discard.confirm}
      </>
    );
  }
  if (title === null) return null;
  return (
    <aside
      aria-label={title}
      data-map-overlay
      className="absolute bottom-3 right-3 top-3 z-30 flex w-[400px] max-w-[calc(100%-24px)] flex-col border border-accent-line bg-panel text-ink shadow-[-12px_0_32px_var(--color-shadow)]"
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 pb-3 pt-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <SurfaceKicker>{kicker}</SurfaceKicker>
          <h2 className="m-0 font-display text-[24px] font-semibold leading-tight text-head">
            {title}
          </h2>
        </div>
        <IconButton aria-label="Close panel" onClick={discard.close}>
          <X aria-hidden="true" />
        </IconButton>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-5 pt-4">
        {body}
      </div>
      {discard.confirm}
    </aside>
  );
}
