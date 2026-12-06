import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { NumberInput } from "@/components/ui/number-input";

/**
 * Sell, then its price in place to change before the sale (the copies' suggested price at first),
 * "Sell for N gc", which sells, and Cancel, which backs out (William, 6 Dec 2026: "dont need to see
 * the equip dropdown when selling but also need a way to back out of selling"). While selling the
 * row's other actions (`others`: Equip, Move to, Stash...) are hidden, so the sale has the row.
 */
export default function SellControl({
  suggested,
  onSell,
  others,
  className,
}: {
  suggested: number;
  onSell: (price: number) => void;
  /** The row's other actions, shown before Sell and hidden while a sale is being priced. */
  others?: ReactNode;
  /** The buttons' size class (a unit's item row keeps them small). */
  className?: string;
}) {
  const [selling, setSelling] = useState(false);
  const [price, setPrice] = useState(String(suggested));
  const sellFor = Number(price) || 0;

  if (selling) {
    return (
      <span className="flex items-center gap-1.5">
        <NumberInput
          compact
          aria-label="Sale price"
          inputSize="sm"
          className="h-8 w-16"
          containerClassName="h-8"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
        <Button size="sm" className={className} onClick={() => onSell(sellFor)}>
          Sell for {sellFor} gc
        </Button>
        <IconButton
          aria-label="Cancel sale"
          className="h-8 w-8"
          onClick={() => {
            setSelling(false);
            setPrice(String(suggested));
          }}
        >
          <X aria-hidden="true" />
        </IconButton>
      </span>
    );
  }
  return (
    <>
      {others}
      <Button size="sm" variant="secondary" className={className} onClick={() => setSelling(true)}>
        Sell
      </Button>
    </>
  );
}
