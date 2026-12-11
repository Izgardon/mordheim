import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { PrebattlePage } from "@/features/battles/hooks/usePrebattlePage";

/**
 * Start battle's question: whether to start, warning first of the game's charts not rolled yet
 * ("Weather hasn't been rolled. Start anyway?"; William, 10 Dec 2026: "try and make sure they are
 * rolled by showing a warning when starting the battle without rolling"). The player may go ahead.
 */
export default function PrebattleStartConfirm({
  start,
  flags,
}: Pick<PrebattlePage, "start" | "flags">) {
  return (
    <ConfirmDialog
      open={start.isOpen}
      onOpenChange={start.openChange}
      description={flags.startQuestion}
      confirmText={flags.startConfirmText}
      confirmVariant="primary"
      isConfirming={start.isStarting}
      error={start.error}
      onConfirm={() => void start.start()}
    />
  );
}
