import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A store row's Get, which opens its buying form; Close while it is open. */
export default function GetButton({
  open,
  isMobile,
  onOpen,
}: {
  open: boolean;
  isMobile: boolean;
  onOpen: (open: boolean) => void;
}) {
  return (
    <Button
      variant={open ? "ghost" : "secondary"}
      aria-expanded={open}
      onClick={() => onOpen(!open)}
      className={cn(
        "shrink-0 px-3",
        isMobile ? "min-w-16" : "min-w-[72px]",
        open && "border-border"
      )}
    >
      {open ? "Close" : "Get"}
    </Button>
  );
}
