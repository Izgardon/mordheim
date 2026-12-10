import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { useSurface, type AskAt, type SurfaceFrameApi } from "./surface-context";

/*
 * "Discard changes?" before a long form closes with what was typed in it unsaved (William, 5 Nov
 * 2026: any form with more than 8 inputs, in a drawer, sheet or dialog). A form knows it is dirty
 * from a snapshot of its state taken when it (re)loads; a form of several parts (the template
 * editor's sections) has each part report into the drawer's registry. Short forms don't ask. The
 * question is asked where the close came from (William, 10 Dec 2026: "when on mobile and i swipe
 * a form sheet away that has changes it can be unclear i have to click save or discard as i am
 * looking at the top of the screen", then "could we make it center of screen and not full
 * width?"): a drag down, a tap outside, the × or Escape ask in a small card in the screen's
 * middle, a footer's Cancel in the footer. While it holds changes its surface refuses a drag down,
 * resisting it (`useSheetDrag`).
 */

/** Whether `state` has moved since the last `markClean()` (called where the form loads an entry). */
export function useDirtySince(state: unknown) {
  const now = JSON.stringify(state);
  const [clean, setClean] = useState(now);
  const [marking, setMarking] = useState(false);
  // the snapshot is taken on the render that has the loaded state (React's "adjust state on render")
  if (marking) {
    setMarking(false);
    setClean(now);
  }
  const markClean = useCallback(() => setMarking(true), []);
  return { dirty: !marking && now !== clean, markClean };
}

/**
 * Closing that asks first while `dirty`: `close()` closes straight away when nothing changed,
 * else asks (Discard closes, Keep editing stays); render `confirm` inside the form's surface.
 * Where it asks is read as `close()` runs: the screen's middle while its surface is closing from
 * its top.
 */
export function useDiscardChanges({ dirty, onClose }: { dirty: boolean; onClose: () => void }) {
  const [asking, setAsking] = useState<AskAt | null>(null);
  const frame = useRef<SurfaceFrameApi | null>(null);
  const close = () => (dirty ? setAsking(frame.current?.askAt() ?? "bottom") : onClose());
  const confirm = (
    <DiscardQuestion
      dirty={dirty}
      frame={frame}
      asking={asking}
      onAnswer={() => setAsking(null)}
      onDiscard={onClose}
    />
  );
  return { close, confirm };
}

/** The question, and the hold on its surface while there are changes to lose. */
function DiscardQuestion(props: {
  dirty: boolean;
  frame: MutableRefObject<SurfaceFrameApi | null>;
  asking: AskAt | null;
  onAnswer: () => void;
  onDiscard: () => void;
}) {
  const { dirty, frame, asking, onAnswer, onDiscard } = props;
  const surface = useSurface()?.frame ?? null;
  const id = useId();
  useLayoutEffect(() => {
    frame.current = surface;
    if (!surface) return;
    surface.hold(id, dirty);
    return () => surface.hold(id, false);
  }, [surface, frame, id, dirty]);
  return (
    <ConfirmDialog
      open={asking !== null}
      at={asking ?? undefined}
      onOpenChange={(open) => (open ? null : onAnswer())}
      title="Discard your changes?"
      description="What you changed here isn't saved and is lost."
      confirmText="Discard"
      cancelText="Keep editing"
      onConfirm={() => {
        onAnswer();
        onDiscard();
      }}
    />
  );
}

type Registry = { report: (key: string, dirty: boolean) => void };
const DirtyRegistryContext = createContext<Registry | null>(null);

/**
 * A drawer or sheet holding a form of several parts: whether any part reports changes, and the
 * registry its parts report into (`<DirtyRegistry value>` around them, `useReportDirty` in each).
 */
export function useDirtyRegistry() {
  const [dirtyKeys, setDirtyKeys] = useState<ReadonlySet<string>>(() => new Set());
  const report = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys((keys) => {
      if (keys.has(key) === dirty) return keys;
      const next = new Set(keys);
      if (dirty) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const value = useMemo(() => ({ report }), [report]);
  return { dirty: dirtyKeys.size > 0, value };
}

export function DirtyRegistry({ value, children }: { value: Registry; children: ReactNode }) {
  return <DirtyRegistryContext.Provider value={value}>{children}</DirtyRegistryContext.Provider>;
}

/** A part of a form reports whether it holds changes (none once it goes). */
export function useReportDirty(dirty: boolean) {
  const registry = useContext(DirtyRegistryContext);
  const key = useId();
  useEffect(() => {
    registry?.report(key, dirty);
  }, [registry, key, dirty]);
  useEffect(() => () => registry?.report(key, false), [registry, key]);
}
