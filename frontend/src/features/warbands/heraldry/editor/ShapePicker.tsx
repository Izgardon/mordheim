import { cn } from "@/lib/utils";

import { Banner } from "../Banner";
import { BANNER_SHAPES, type BannerShape, type SigilName } from "../heraldry";

import { PICKED, TILE } from "./tiles";

type Props = {
  value: BannerShape;
  sigil: SigilName | null;
  colour: string;
  sigilColour: string;
  onPick: (shape: BannerShape) => void;
};

/** Every banner shape drawn as it would hang, in the warband's colours and sigil, as radios. */
export function ShapePicker({ value, sigil, colour, sigilColour, onPick }: Props) {
  return (
    <div
      role="radiogroup"
      aria-label="Shape"
      className="grid grid-cols-7 gap-2 max-[960px]:grid-cols-5"
    >
      {BANNER_SHAPES.map((shape) => (
        <button
          key={shape.key}
          type="button"
          role="radio"
          aria-checked={shape.key === value}
          aria-label={shape.name}
          title={shape.name}
          onClick={() => onPick(shape.key)}
          className={cn(TILE, "h-20 pt-1", shape.key === value && PICKED)}
        >
          <Banner
            shape={shape.key}
            sigil={sigil}
            colour={colour}
            sigilColour={sigilColour}
            variant="hanging"
            className="h-16 w-auto"
          />
        </button>
      ))}
    </div>
  );
}
