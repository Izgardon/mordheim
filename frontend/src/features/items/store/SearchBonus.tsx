import { Minus, Plus } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";

/** A rare search's bonus, −3 to +10, stepped with − and +; shut while the search is locked. */
export default function SearchBonus({
  bonus,
  shut,
  isMobile,
  onBonus,
}: {
  bonus: number;
  shut: boolean;
  isMobile: boolean;
  onBonus: (bonus: number) => void;
}) {
  const step = isMobile ? "h-10 w-10" : "h-8 w-8";
  return (
    <div
      role="group"
      aria-label="Search bonus"
      data-no-sheet-drag=""
      className="flex items-center gap-1.5"
    >
      <span className="text-xs font-bold text-muted-foreground">Bonus</span>
      <IconButton
        aria-label="Lower the bonus"
        className={step}
        disabled={shut || bonus <= -3}
        onClick={() => onBonus(bonus - 1)}
      >
        <Minus aria-hidden="true" />
      </IconButton>
      <span className="min-w-[30px] text-center font-mono text-sm font-bold text-head">
        {bonus > 0 ? `+${bonus}` : bonus}
      </span>
      <IconButton
        aria-label="Raise the bonus"
        className={step}
        disabled={shut || bonus >= 10}
        onClick={() => onBonus(bonus + 1)}
      >
        <Plus aria-hidden="true" />
      </IconButton>
    </div>
  );
}
